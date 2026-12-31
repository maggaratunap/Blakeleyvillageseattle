// The clouds: marches rays through a 3D noise volume and lights them by the sun. gcc -Ofast -march=native -fopenmp cloud.c -lm -o sky/cloud (after skynoise.py)
// Fair-weather clouds and overcast seen from the ground, ray marched. out: opacity, sunlight, skylight as float32 triples.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define N 128
static unsigned char V[N*N*N*2];
typedef struct {float x,y,z;} v3;
static inline float cl(float x){return x<0?0:x>1?1:x;}
static inline float sm(float a,float b,float x){float t=cl((x-a)/(b-a));return t*t*(3-2*t);}
static inline float mixf(float a,float b,float t){return a+(b-a)*t;}
static inline float smp(float x,float y,float z,int c){ // trilinear, repeating; x,y,z in tiles
  x=x*N-.5f;y=y*N-.5f;z=z*N-.5f;float fx=floorf(x),fy=floorf(y),fz=floorf(z);int a=(int)fx&127,b=(int)fy&127,k=(int)fz&127,A=(a+1)&127,B=(b+1)&127,K=(k+1)&127;x-=fx;y-=fy;z-=fz;
  #define T(i,j,l) V[(((l)*N+(j))*N+(i))*2+c]
  float p=mixf(mixf(T(a,b,k),T(A,b,k),x),mixf(T(a,B,k),T(A,B,k),x),y),q=mixf(mixf(T(a,b,K),T(A,b,K),x),mixf(T(a,B,K),T(A,B,K),x),y);return mixf(p,q,z)/255.f;}
static float BASE=1300,THICK=1700,COV=.5,SIG=.045,SEED=0,WX=0,WZ=0,CIR=0;static int KIND=0;
static const float RE=6371000;
static float dens(v3 p,int fine){ // p.y = height above the ground
  float h=(p.y-BASE)/THICK;if(h<=0||h>=1)return 0;float X=p.x+WX,Z=p.z+WZ;
  float c=smp(X/46000+SEED,.31f+SEED,Z/46000,0)*.40f+smp(X/15000,.77f+SEED,Z/15000+SEED,0)*.60f;
  if(KIND==0){ c=sm(.62f-COV*.30f,.86f-COV*.30f,c);if(c<=0)return 0;
    float top=.16f+.84f*c, pr=sm(0,.05f,h)*sm(top,top*.35f,h);if(pr<=0)return 0;
    float n=smp(X/4300,p.y/4300,Z/4300,0)*.68f+smp(X/1500+.3f,p.y/1500,Z/1500,0)*.32f;
    float d=n*(.45f+.55f*pr)-(1.f-.62f*c*(.35f+.65f*pr))*.78f+.02f; d*=pr>.02f?1:0; if(d<=0)return 0;
    if(fine){float e=smp(X/820,p.y/820,Z/820,1)*.55f+smp(X/250,p.y/250,Z/250,1)*.45f; e=mixf(1-e,e,cl(h*5)); d-=(1-e)*.23f*(1-cl(d*1.7f)); if(d<=0)return 0;}
    return cl(d*5.f)*(.55f+.75f*h); }
  // a closed deck
  float under=KIND==1?.34f:.20f, n=smp(X/3400,p.y/2400,Z/3400,0)*.6f+smp(X/1300,p.y/1300,Z/1300,0)*.4f, b=under*(1-c)*1.3f+(1-n)*under*1.1f, pr=sm(b,b+.16f,h)*sm(1,.8f,h);
  float d=pr*(.35f+.65f*n);if(fine){float e=smp(X/620,p.y/620,Z/620,1);d-=(1-e)*.22f*(1-pr);}return cl(d); }
static inline float hg(float c,float g){return (1-g*g)/(4*3.14159265f*powf(1+g*g-2*g*c,1.5f));}
int main(int n,char**a){ // out kind el az W H steps cov seed windx windz
  FILE*f=fopen("sky/noise.bin","rb");if(fread(V,1,sizeof V,f)!=sizeof V)return 1;fclose(f);
  KIND=atoi(a[2]);float el=atof(a[3])*.0174532925f,az=atof(a[4])*.0174532925f;int W=atoi(a[5]),H=atoi(a[6]),ST=atoi(a[7]);COV=atof(a[8]);SEED=atof(a[9]);WX=atof(a[10]);WZ=atof(a[11]);CIR=atof(a[12]);
  if(KIND){BASE=KIND==1?1100:700;THICK=KIND==1?750:1300;SIG=KIND==1?.02f:.018f;}
  if(el<.05f)el=.05f; v3 S={sinf(az)*cosf(el),sinf(el),-cosf(az)*cosf(el)};
  if(W==0){ // finds a place in the pattern where the sun is free: tries offsets, prints the first good one
    float lo=atof(a[13]),hi=atof(a[14]);int g0=atoi(a[15]);for(int g=g0;g<g0+6000;g++){ WX=(g*7919%997)*170.f; WZ=(g*104729%991)*170.f; float worst=1; for(int q=0;q<9;q++){ float r=q?(q<5?.035f:.075f):0,aa=q*1.5708f+(q>4?.785f:0),E=el+r*sinf(aa),Z=az+r*cosf(aa)/cosf(el); if(E<.012f)continue; v3 d={sinf(Z)*cosf(E),sinf(E),-cosf(Z)*cosf(E)}; double b=(double)RE*d.y;float t0=(float)(sqrt(b*b+2.*RE*BASE+(double)BASE*BASE)-b),t1=(float)(sqrt(b*b+2.*RE*(BASE+THICK)+(double)(BASE+THICK)*(BASE+THICK))-b);if(t1>t0+26000)t1=t0+26000;float tau=0;for(int k=0;k<160;k++){float t=t0+(t1-t0)*(k+.5f)/160;v3 p={d.x*t,d.y*t+(t*t*(1-d.y*d.y))/(2*RE),d.z*t};tau+=dens(p,1)*SIG*(t1-t0)/160;} float T=expf(-tau)*(1); if(q>4)T=T*.5f+.5f; if(T<worst)worst=T; } if(worst>.94f){ float s=0,n=0;for(int j=0;j<14;j++)for(int i=0;i<40;i++){float E=.10f+j*.09f,Z=i*.15708f,w=cosf(E)*sinf(E);v3 d={sinf(Z)*cosf(E),sinf(E),-cosf(Z)*cosf(E)};float t0=BASE/d.y,t1=(BASE+THICK)/d.y,tau=0;for(int k=0;k<24;k++){float t=t0+(t1-t0)*(k+.5f)/24;v3 p={d.x*t,d.y*t,d.z*t};tau+=dens(p,1)*SIG*(t1-t0)/24;}s+=w*(1-expf(-tau));n+=w;} if(s/n<lo||s/n>hi)continue;printf("%.0f %.0f\n",WX,WZ);return 0;} } printf("none\n");return 1; }
  float*o=malloc(12l*W*H);
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<H;j++)for(int i=0;i<W;i++){ float e=1.5707963f*powf((j+.5f)/H,1.5f),u=((i+.5f)/W-.5f)*6.2831853f;v3 d={sinf(u)*cosf(e),sinf(e),-cosf(u)*cosf(e)};
    // where the ray meets the curved layer
    #define HIT(alt) (sqrtf(RE*d.y*RE*d.y+2*RE*(alt)+(alt)*(alt))-RE*d.y)
    double b=(double)RE*d.y;float t0=(float)(sqrt(b*b+2.*RE*BASE+(double)BASE*BASE)-b),t1=(float)(sqrt(b*b+2.*RE*(BASE+THICK)+(double)(BASE+THICK)*(BASE+THICK))-b);if(t1>t0+26000)t1=t0+26000;
    float mu=d.x*S.x+d.y*S.y+d.z*S.z,T=1,L=0,A=0,D=0,WD=0; int m=ST; float dt=(t1-t0)/m; unsigned hs=(unsigned)(i*73856093)^(unsigned)(j*19349663);hs=hs*1103515245u+12345u;hs^=hs>>15;hs*=2654435761u;float jit=((hs>>8)&0xffff)/65536.f;
    float t=t0+dt*jit;
    while(t<t1&&T>.004f){ v3 p={d.x*t,0,d.z*t};p.y=d.y*t+(t*t*(1-d.y*d.y))/(2*RE); float s=dens(p,1);
      if(s>0){ float ex=s*SIG,h=(p.y-BASE)/THICK;
        float tau=0,q=KIND?60:45,at=0;for(int k=0;k<7;k++){float len=q;v3 r={p.x+S.x*(at+len*.5f),p.y+S.y*(at+len*.5f),p.z+S.z*(at+len*.5f)};tau+=dens(r,k<4)*len*SIG;at+=len;q*=1.75f;if(tau>30)break;}
        // light that has been scattered more than once goes deeper and loses its direction
        float l=0,aa=1,bb=1,cc=1;for(int k=0;k<4;k++){l+=bb*expf(-tau*aa)*(.72f*hg(mu,.78f*cc)+.28f*hg(mu,-.22f*cc));aa*=.33f;bb*=.62f;cc*=.5f;}
        float amb=KIND?mixf(.20f,1.f,h*h):mixf(.30f,1.f,powf(cl(h*1.5f),.8f))*(1-.45f*cl(s*1.2f)*(1-h));
        float tr=expf(-ex*dt),w=T*(1-tr);L+=w*l*3.14159f*1.9f;A+=w*amb;D+=w*t;WD+=w;T*=tr; t+=dt; } else { v3 q={d.x*(t+dt),0,d.z*(t+dt)};q.y=d.y*(t+dt)+((t+dt)*(t+dt)*(1-d.y*d.y))/(2*RE);t+=dens(q,0)>0?dt:2*dt; } }
    if(KIND==0&&CIR>0){ float hi=9000,tc=(float)(sqrt(b*b+2.*RE*hi+(double)hi*hi)-b),X=d.x*tc+WX*.6f,Z=d.z*tc+WZ*.6f,x=X*.86f+Z*.5f,z=Z*.86f-X*.5f,bend=smp(x/60000,.1f+SEED,z/60000,0)*2600; z+=bend; float m1=smp(x/90000,.52f+SEED,z/52000,0),s1=smp(x/70000,.22f,z/11000,0)*.42f+smp(x/26000,.62f,z/3600,0)*.33f+smp(x/8000,.82f,z/1300,0)*.25f; float k=sm(.46f,.86f,m1*.6f+s1*.4f)*CIR*.42f; if(d.y<.04f)k*=d.y/.04f; float w=T*k; L+=w*(.16f+.30f*hg(mu,.7f))*1.9f*1.2f; A+=w*.75f; D+=w*fminf(tc,60000); WD+=w; T*=1-k; }
    float op=1-T; if(WD>1e-4f){ float far=D/WD; float air=expf(-far/45000.f); op*=mixf(.0f,1.f,air); if(1-T>1e-4f){L/=(1-T);A/=(1-T);} } else L=A=0;
    float*q=o+3l*(j*W+i);q[0]=op;q[1]=L;q[2]=A; }
  f=fopen(a[1],"wb");fwrite(o,4,3l*W*H,f);fclose(f);return 0;}
