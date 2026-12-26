import cv2,numpy as np,sys
pre,n,c=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);I=[cv2.imread(f'{pre}{i}.jpg') for i in range(n)];I=[cv2.resize(i,(640,360),interpolation=cv2.INTER_AREA) for i in I]
while len(I)%c: I.append(np.zeros_like(I[0]))
cv2.imwrite(sys.argv[4],np.vstack([np.hstack(I[k:k+c]) for k in range(0,len(I),c)]))
