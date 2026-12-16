// Static diffuse lighting baker. Embree 4 C ABI (RTCScene, RTCGeometry).
#include <vector>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cassert>
using namespace std;
namespace rtc {
struct alignas(16) Ray {float x,y,z,near,dx,dy,dz,time,far; unsigned mask,id,flags;};
struct alignas(16) Hit {float nx,ny,nz,u,v; unsigned prim,geom,instance[10];};
struct RayHit {Ray ray; Hit hit;};
extern "C" {
void *rtcNewDevice(const char*),*rtcNewScene(void*),*rtcNewGeometry(void*,unsigned);
void rtcSetSharedGeometryBuffer(void*,unsigned,unsigned,unsigned,const void*,size_t,size_t,size_t);
void rtcCommitGeometry(void*),rtcCommitScene(void*);
unsigned rtcAttachGeometry(void*,void*);
void rtcIntersect1(void*,RayHit*,void*);
}
}
struct V {
 float x,y,z;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(float t)const{return{x*t,y*t,z*t};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return{y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return (*this)*(1.f/sqrtf(max(1.e-15f,dot(*this))));}
};
struct Chart {int x,y,w,h,n,start;};
struct Vertex {int x,y,i;};
struct Light {V p; float power,type;};
struct Window {V p;float w,h,angle;};
template<class T> vector<T> read(const char* path){
 FILE*f=fopen(path,"rb");assert(f);fseek(f,0,SEEK_END);vector<T> v(ftell(f)/sizeof(T));rewind(f);
 auto count=fread(v.data(),sizeof(T),v.size(),f);assert(count==v.size());fclose(f);return v;
}
void *scene;
float trace(V o,V d,float dist=20){
 rtc::RayHit query;
 query.ray={o.x,o.y,o.z,.001f,d.x,d.y,d.z,0,dist,~0u,0,0};
 query.hit.geom=~0u;
 rtc::rtcIntersect1(scene,&query,nullptr);
 return query.ray.far;
}
const auto lights=read<Light>(".bake/lights");
const auto windows=read<Window>(".bake/windows");
const int W=4096;
V result[W*W];
static thread_local uint32_t seed=122;
inline float random01(){seed=seed*1664525+1013904223;return (seed>>8)/16777216.f;}
const V warm={1,.671,.405},white={1,.921,.829},sky={.91,.965,1};
V shade(V p,V n,int index){
 seed=(index+1)*19349663u;
 p=p+n*.009;
 const V t=n.cross(fabs(n.x)>.7f?V{0,0,1}:V{1,0,0}).unit(), b=n.cross(t);
 float ao=0,day=0,direct=0;
 const int N=48;
 const float phase=random01()*6.283185f;
 for(int i=0;i<N;i++){
  float f=(i+.5f)/N, a=i*2.399963f+phase;
  V d=(t*cosf(a)+b*sinf(a))*sqrtf(f)+n*sqrtf(1-f);
  float l=trace(p,d);
  ao+=l/(l+.327f);
  if(l>19)day+=1.f/N;
 }
 ao/=N;
 // Sample visible apertures separately to reduce variance away from windows.
 float exposure=0;
 for(auto &w:windows){
  V v=w.p-p;
  float dist=v.dot(v);
  if(dist>49 || n.dot(v)<-1.55f)continue;
  float area=w.w*w.h;
  float sum=0;
  for(int i=0;i<12;i++){
   float dx=((i%4+random01())*.25f-.5f)*w.w;
   float dy=((i/4+random01())/3.f-.5f)*w.h;
   V d=(v+(w.angle?V{0,dy,dx}:V{dx,dy,0}));
   float r2=d.dot(d),r=sqrtf(r2);
   d=d*(1.f/r);
   float cos=n.dot(d);
   if(cos>0 && trace(p,d,r+.14f)>r+.135f)
    sum+=cos*fabsf(w.angle?d.x:d.z)/(r2+.09f);
  }
  exposure+=sum*area/(12*3.14159f);
 }
 float ambient=.438f+.11f*n.y+.064f*max(0.f,1.f-abs(p.z-8)*.31f);
 float glow=0;
 for(auto &l:lights){
  V v=l.p-p;
  float r2=v.dot(v);
  if(l.type==2){
   if(r2>.85f || p.y<2.62f)continue;
   float a=max(0.f,n.dot(v));
   glow+=l.power*a*max(0.f,.85f-r2)/(r2+.023f);
   continue;
  }
  if(r2>12)continue;
  float r=sqrtf(r2);
  V d=v*(1.f/r);
  float k=n.dot(d);
  if(k<=0)continue;
  if(l.type==1){
   float u=max(0.f,d.y);
   k*=.065f+.52f*u*u+1.6f*powf(u,15);
  }
  if(k<.015f)continue;
  if(trace(p,d,r)>r-(l.type==0?.162f:.064f))
   glow+=k*l.power*max(.0f,1.f-r2/12)/(r2+(l.type==1?.305f:.082f));
 }
 V sun=V{.48,.61,1}.unit();
 if(n.dot(sun)>0 && p.z>5.8f)
 for(int i=0;i<6;i++){
  V d=sun+V{random01()-.5f,random01()-.5f,0}*.034f;
  if(trace(p,d)>19)direct+=n.dot(sun)*.43f;
 }
 return white*(ambient*ao*ao*1.27f)+warm*(glow*(.22f+.78f*ao))+sky*(1.98f*min(.8f,exposure)+day*.91f)+V{1,.817,.564}*direct;
}
V sample(const vector<V>& v,int i,int stride,float u,float t){
 return (v[i]*(1-u)+v[i+1]*u)*(1-t)+(v[i+stride]*(1-u)+v[i+stride+1]*u)*t;
}
int main(){
 auto pos=read<V>(".bake/v"),normal=read<V>(".bake/normals");auto tris=read<unsigned>(".bake/tri");
 auto charts=read<Chart>(".bake/charts");auto vertices=read<Vertex>(".bake/vertices");
 auto device=rtc::rtcNewDevice(nullptr);scene=rtc::rtcNewScene(device);
 auto g=rtc::rtcNewGeometry(device,0);
 size_t count=pos.size();pos.push_back({});
 rtc::rtcSetSharedGeometryBuffer(g,1,0,0x9003,pos.data(),0,12,count);
 rtc::rtcSetSharedGeometryBuffer(g,0,0,0x5003,tris.data(),0,12,tris.size()/3);
 rtc::rtcCommitGeometry(g);rtc::rtcAttachGeometry(scene,g);rtc::rtcCommitScene(scene);
 printf("floor ray %.3f\n",trace({0,1,6},{0,-1,0}));fflush(stdout);
 #pragma omp parallel for schedule(dynamic,128)
 for(auto v:vertices){
  int id=v.y*W+v.x;result[id]=shade(pos[v.i],normal[v.i],id);
 }
 #pragma omp parallel for schedule(dynamic,1)
 for(auto c:charts){
  for(int y=0;y<c.h;y++)for(int x=0;x<c.w;x++){
   float u=(float)x*c.n/(c.w-1),v=(float)y*c.n/(c.h-1);
   int a=min(c.n-1,int(u)),b=min(c.n-1,int(v)),i=c.start+b*(c.n+1)+a;
   int id=(c.y+y)*W+c.x+x;
   result[id]=shade(sample(pos,i,c.n+1,u-a,v-b),sample(normal,i,c.n+1,u-a,v-b).unit(),id);
  }
 }
 auto f=fopen(".bake/rgb","wb");fwrite(result,sizeof(result),1,f);fclose(f);
}
