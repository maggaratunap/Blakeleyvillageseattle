# rs.sh "k i s t dir [pitch] [h]" ... : room views, two browsers side by side -> ref/s.jpg   (T=noon SEAS=)
cd /home/user/bv; C=(); for a in "$@"; do C+=("$(python3 gcam.py $a)"); done; n=${#C[@]}; h=$(((n+1)/2)); rm -f ref/r[0-9]*.jpg ref/qa*.jpg ref/qb*.jpg
export W=${W:-960} HH=${HH:-600}; node shot.cjs ref/qa ${T:-noon} model "${C[@]:0:h}" 2>&1 | grep -v "ERR_F\|^load" & [ $n -gt 1 ] && node shot.cjs ref/qb ${T:-noon} model "${C[@]:h}" 2>&1 | grep -v "ERR_F\|^load"; wait
python3 - <<'P'
import cv2,glob,numpy as np
k=lambda p:sorted(glob.glob(f'ref/{p}[0-9]*.jpg'),key=lambda s:int(s[6:-4]));v=[cv2.imread(f) for f in k('qa')+k('qb')]
if len(v)%2: v.append(np.zeros_like(v[0]))
cv2.imwrite('ref/s.jpg',np.vstack([np.hstack(v[i:i+2]) for i in range(0,len(v),2)]))
P
