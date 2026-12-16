from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter
data=np.fromfile('.bake/rgb','f').reshape(4096,4096,3)
for x,y,w,h,_,__ in np.fromfile('.bake/charts','i').reshape(-1,6):
 block=data[y:y+h,x:x+w]
 filtered=gaussian_filter(block,(1.12,1.12,0),mode='nearest')
 data[y-3:y+h+3,x-3:x+w+3]=np.pad(filtered*.82+block*.18,((3,3),(3,3),(0,0)),mode='edge')
# Store diffuse irradiance with a 4x linear range, decoded by the sRGB sampler.
img=Image.fromarray((np.clip(data*.25,0,1)**(1/2.2)*255).astype('uint8'))
img.save('public/maps/light.webp',quality=95,method=4)
