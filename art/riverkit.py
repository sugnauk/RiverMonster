"""Blender 4.3: blender -b -t 4 -P art/riverkit.py. Run at project root."""
import bpy, bmesh, gzip, json, random, math
from math import pi, sin, cos
from mathutils import Vector as V, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(12)
kit={}
materials={}
ink='152329'; coal='29373b'; iron='60757a'; chrome='c0cdca'; brass='ce903f'; gold='ffce71'
jade='11615f'; sea='2a8783'; red='b73a24'; flame='ef692f'; cream='f5e3be'; rope='c79b63'
wood='97552e'; dark='503427'; leather='613e2d'; skin='aa6948'; khaki='b99b65'
boards=['925632','9d633c','895435','ac7145','a06742','805237']
def start(name):
 global verts,faces,colours,title
 verts=[];faces=[];colours=[];title=name
def add(v,f,c):
 n=len(verts);verts.extend((x,-z,y) for x,y,z in v)
 for face in f:
  faces.append([i+n for i in face]);colours.append(c)
def end():
 mesh=bpy.data.meshes.new(title)
 mesh.from_pydata(verts,[],faces)
 palette=list(dict.fromkeys(colours))
 for c in palette:
  if c not in materials:
   m=bpy.data.materials.new(c)
   m.diffuse_color=tuple((x/255)**2.2 for x in bytes.fromhex(c))+(1,)
   m.metallic=.6 if c in (iron,chrome,brass,gold) else 0
   m.roughness=.34 if m.metallic else .69
   materials[c]=m
  mesh.materials.append(materials[c])
 for f,c in zip(mesh.polygons,colours):f.material_index=palette.index(c)
 bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
 mesh.update();mesh.calc_loop_triangles()
 obj=bpy.data.objects.new(title,mesh);bpy.context.collection.objects.link(obj)
 obj.location=((len(kit)%5)*9,(len(kit)//5)*14,0)
 kit[title]=[palette,[[round(a,6) for a in (v.co.x,v.co.z,-v.co.y)] for v in mesh.vertices],[[*f.vertices,f.material_index] for f in mesh.loop_triangles]]
def loft(rows,c,cap=True):
 n=len(rows[0]);f=[]
 for j in range(len(rows)-1):
  for k in range(n):
   a=j*n+k;b=j*n+(k+1)%n
   f.append([a,b,b+n,a+n])
 if cap:f+=[list(range(n)),list(range(len(rows)*n-n,len(rows)*n))]
 add(sum(rows,[]),f,c)
def box(c,x,y,z,w,h,d,b=0,rot=0):
 w/=2;h/=2;d/=2;b=min(w*.85,d*.85,h*.85,b)
 rows=[]
 for Y,q in ([(-h,b*.75),(-h+b,0),(h-b,0),(h,b*.75)] if b else [(-h,0),(h,0)]):
  a=w-q;e=d-q;t=b-q
  rows.append([(x+X*cos(rot)-Z*sin(rot),y+Y,z+Z*cos(rot)+X*sin(rot)) for X,Z in ([(-a+t,-e),(a-t,-e),(a,-e+t),(a,e-t),(a-t,e),(-a+t,e),(-a,e-t),(-a,-e+t)] if b else [(-a,-e),(a,-e),(a,e),(-a,e)])])
 loft(rows,c)
def frame(axis):
 u=V(axis).normalized();v=u.orthogonal().normalized();return v,u.cross(v)
def tube(c,a,b,r,s=None,n=10):
 v,w=frame(V(b)-V(a))
 loft([[V(p)+(v*cos(i*2*pi/n)+w*sin(i*2*pi/n))*R for i in range(n)] for p,R in [(a,r),(b,s if s!=None else r)]],c)
def cyl(c,x,y,z,r,h,n=12):
 tube(c,(x,y-h/2,z),(x,y+h/2,z),r,n=n)
def ring(c,p,axis,r,t,n=20,k=6):
 v,w=frame(axis);u=V(axis).normalized()
 loft([[V(p)+(v*cos(i*2*pi/n)+w*sin(i*2*pi/n))*(r+t*cos(j*2*pi/k))+u*t*sin(j*2*pi/k) for j in range(k)] for i in range(n+1)],c,False)
def oval(c,x,y,z,w,h,d,n=12):
 loft([[(x+w*cos(a)*cos(i*2*pi/n),y+h*sin(a),z+d*cos(a)*sin(i*2*pi/n)) for i in range(n)] for a in [-1.52,-1.04,-.55,0,.55,1.04,1.52]],c)
def path(c,v,r,n=8):
 for a,b in zip(v,v[1:]):tube(c,a,b,r,n=n)
def case(x,y,z,w=.54,h=.37,d=.41,c=jade):
 box(c,x,y+h*.45,z,w,h*.9,d,.034)
 box(ink,x,y+h*.89,z,w+.012,.035,d+.012,.01)
 box(cream,x,y+h,z,w+.024,.072,d+.024,.018)
 for i in [-1,1]:
  box(iron,x+w*i*.3,y+h*.88,z+d*.51,.052,.091,.022,.008)
  box(ink,x+i*w*.51,y+h*.7,z,.029,.041,d*.5)
 box(c,x,y+h+.039,z,w*.72,.01,d*.69)
def buoy(x,y,z,r=.3):
 ring(flame,(x,y,z),(0,0,1),r,.068,28,9)
 for i in range(4):
  a=i*pi/2+.58
  A=lambda t:(x+r*cos(t),y+r*sin(t),z)
  tube(cream,A(a-.14),A(a+.14),.071,n=12)
def coil(x,y,z):
 for i in range(5):ring(rope,(x,y+.018*i,z),(0,1,0),.18-.014*i,.014)
 path(rope,[(x+.17,y,z),(x+.24,y,z+.16),(x+.12,y,z+.22),(x+.03,y,z+.31)],.014)
def lamp(x,y,z):
 cyl(ink,x,y+.032,z,.115,.065)
 cyl('ffca6d',x,y+.155,z,.079,.205)
 for i in [-1,1]:cyl(iron,x+i*.091,y+.156,z,.011,.218,6)
 tube(jade,(x,y+.25,z),(x,y+.316,z),.135,.06)
 ring(brass,(x,y+.346,z),(0,0,1),.055,.008)
def motor(z):
 box(ink,0,.36,z,.37,.25,.32,.04)
 box(coal,0,.23,z+.22,.26,.92,.29,.062)
 box(ink,0,.79,z+.19,.52,.55,.68,.098)
 box(iron,0,1.04,z+.19,.48,.07,.58,.03)
 box(red,0,.8,z+.19,.53,.067,.69,.03)
 for i in range(4):box(chrome,0,.91+i*.02,z+.532,.23,.009,.014)
 tube(ink,(0,.66,z),(.29,.73,z-.55),.035)
 tube(coal,(.29,.73,z-.55),(.33,.75,z-.81),.048)
def paddle(x,y,z):
 tube(rope,(x,y,z-.92),(x,y,z+.92),.024)
 tube(dark,(x-.09,y,z+.92),(x+.09,y,z+.92),.031)
 box(wood,x,y,z-.94,.18,.029,.51,.014)
 for i in [-1,1]:box(cream,x+i*.044,y+.016,z-.95,.012,.004,.41)
def boat(name,rows,c,trim):
 start(name)
 for s in (-1,1):
  for a,b,lo,hi,col in [(.71,.83,-.12,.19,c),(.83,.994,.19,.83,c),(.995,1,.83,.96,trim),(1,1,.96,1.02,cream)]:
   loft([[(s*(r*w-o),-.2+(top+.2)*f,z) for r,f,o in [(a,lo,0),(b,hi,0),(b,hi,.052),(a,lo,.052)]] for z,w,top in rows],col)
  path(dark if name=='Canoe' else chrome,[(s*w,y,z) for z,w,y in rows],.034)
 for (z,w,y),(Z,W,Y) in zip(rows,rows[1:]):
  for i in range(9):
   u=(i-4.5)*.178
   loft([[(r*v,h,t) for r,h in [(u,.14),(u+.174,.14),(u+.174,.19),(u,.19)]] for t,v in [(z,w),(Z,W)]],random.choice(boards))
 for z,w,y in (rows[0],rows[-1]):box(c,0,(y-.12)/2,z,2.04*w,y+.12,.075,.017)
 for z in [-1.22,1.08]:
  w=min(rows,key=lambda p:abs(p[0]-z))[1]*.84
  for s in [-1,1]:
   box(dark,s*w*.86,.344,z,.065,.31,.27)
   box(wood,0,.518,z+s*.098,2*w,.066,.19,.014)
   for j in [-1,1]:cyl(chrome,j*w*.86,.555,z+s*.098,.016,.008)
 for z,w,y in rows[2:-2]:
  for s in (-1,1):tube(trim,(s*w*.74,.18,z),(s*(w-.06),y-.02,z),.026)
 if name=='Canoe':
  paddle(-.32,.59,-.5);case(.13,.19,-.56,.35,.26,.41,red)
 else:
  motor(rows[-1][0]);case(.49,.19,-.73);coil(-.46,.57,-1.2)
  box(red,-.54,.38,1.72,.34,.385,.49,.04)
  cyl(ink,-.54,.59,1.83,.056,.05)
  for s in [-1,1]:
   for z in [-1.4,1.4]:
    cyl(chrome,s*.88,.735,z,.026,.11)
    tube(iron,(s*.88,.78,z-.11),(s*.88,.78,z+.11),.025)
 if name=='Launch':
  for s in [-1,1]:
   for z in [.62,2.25]:tube(chrome,(s*1.04,.64,z),(s*.94,2.46,z-.2),.028)
   path(chrome,[(s*1,.74,-1.46),(s*.92,.99,-1.48),(s*.57,1.06,-2.43),(0,1.04,-2.73)],.024)
  for i in range(9):
   x=(i-4)*.25
   box('ce7136' if i%2 else 'e4964c',x,2.5-.105*x*x,1.21,.256,.08,2.17,.028)
  box(jade,0,2.29,2.21,2.25,.24,.059)
  tube(chrome,(-1.05,1.55,2.18),(1.05,1.55,2.18),.024)
  tube(rope,(-.68,1.84,2.29),(-.68,2.28,2.21),.018)
  buoy(-.68,1.55,2.29)
  box(cream,.67,.86,.64,.52,.98,.56,.052)
  ring(ink,(.67,1.29,.99),(0,0,1),.2,.028)
  tube(iron,(.93,2.39,2.01),(.97,3.44,2.06),.013)
 end()
boat('Skiff',[(-2.67,.15,.85),(-2.35,.58,.77),(-1.48,.91,.69),(-.54,1,.68),(1.47,1,.68),(2.38,.94,.67)],jade,'e09b40')
boat('Canoe',[(-3,.047,.98),(-2.42,.31,.72),(-1.35,.57,.6),(0,.66,.57),(1.35,.57,.6),(2.42,.31,.72),(3,.047,.98)],'803525',rope)
boat('Launch',[(-2.94,.15,.95),(-2.51,.65,.83),(-1.52,1,.75),(0,1.13,.73),(1.48,1.15,.75),(2.6,1.12,.72)],'173c53',red)
boat('Ferry',[(-4,.25,1.09),(-3.49,.84,.96),(-2.58,1.17,.9),(0,1.24,.9),(2.61,1.24,.9),(4,1.15,.85)],jade,flame)
start('Wheelhouse')
box(wood,0,.88,.51,2.32,.16,6.68)
box(cream,0,1.34,.96,2.08,.86,3.67,.051)
box('183744',0,2.026,.96,2.02,.61,3.55,.03)
for s in [-1,1]:
 for z in [-.82,.03,.94,1.89,2.73]:box(cream,s*1.01,2.02,z,.09,.68,.084)
 for z in [-.84,2.75]:box(cream,s*.34,2.02,z,.062,.68,.06)
 for z in [-2.2,-.58,1.53,3.23]:ring(ink,(s*1.25,.77,z),(1,0,0),.29,.089)
box(jade,0,2.41,.91,2.49,.17,4.54,.052)
box(cream,0,2.5,.91,2.51,.042,4.56)
cyl(iron,0,2.98,.61,.04,1.06)
lamp(0,3.5,.61)
buoy(0,1.6,2.85)
case(.52,.99,-1.77);case(-.47,.99,-1.78,c=red)
end()
for name,N in [('Jetty',14),('Landing',36)]:
 start(name)
 for i in range(N):
  z=i*.35-1.63
  box(random.choice(boards),0,.397,z,4+random.uniform(-.035,.035),.15,.34,.009,random.uniform(-.003,.003))
  for s in [-1,1]:
   cyl(iron,s*1.61,.474,z,.018,.008,6)
   box(dark,s*random.random(),.473,z+.08,.65,.001,.005)
 for s in [-1,1]:
  box(dark,s*1.61,.24,-1.8+N*.175,.24,.21,N*.35)
  for i in range(0,N,8):
   z=i*.35-1.55;x=s*1.85
   cyl(dark,x,.18,z,.137,1.96)
   cyl(wood,x,1.17,z,.142,.038)
   for j in range(4):cyl(rope,x,.89+j*.046,z,.149,.041)
   if i+8<N:
    path(rope,[(x,.95-.27*sin(pi*k/8),z+k*.35) for k in range(9)],.026)
    ring(coal,(s*2,.395,z+1.39),(1,0,0),.287,.089)
   if i==0 and s==-1:lamp(x,1.19,z)
 case(1.34,.475,.36,c=red);coil(-1.42,.49,-.79)
 for i in range(2):
  x=1.3-.53*i;z=1.82
  cyl(wood,x,.849,z,.272,.746)
  for j in [-1,0,1]:cyl(iron,x,.85+.29*j,z,.284,.057)
  cyl(rope,x,1.228,z,.251,.012)
 lamp(.77,1.24,1.82)
 buoy(1.26,1.52,1.58,.235)
 end()
start('Gangway')
for i in range(16):box(random.choice(boards),(i+.5)/16,.39,0,.061,.14,1.42)
for s in [-1,1]:
 box(dark,.5,.245,s*.48,1,.2,.16)
 for x in [.02,.5,.98]:box(wood,x,.49,s*.66,.028,1.56,.11)
 box(rope,.5,1.27,s*.66,1,.062,.086)
end()
start('Outpost')
for s in [-1,1]:
 for z in [-2,2]:cyl(dark,s*2,.1,z,.16,2.6)
 box(dark,2.55,2.57,s*1.07,.15,1.47,.12)
 for j in range(5):box(wood,2.55,1.34+j*.269,s*1.86,.1,.245,1.13)
 for j in range(8):box(random.choice(boards),s*1.27,1.23+j*.39,2.51,2.48,.369,.07)
 path(rope,[(2.67,3.98,s*2.43),(2.7,3.5,s*1.18),(2.69,3.7,0)],.022)
 for i in range(13):
  x=s*(.1+i*.225)
  box('375657',x,5.18-abs(x)*.4,0,.259,.149,5.91,.018)
for y in [2.01,3.19]:box(wood,2.58,y,0,.21,.105,2.36)
box(wood,2.86,1,0,1.18,.2,5.2)
for z in [-2.3,2.3]:cyl(dark,3.26,.52,z,.13,2.37)
case(2.96,1.1,1.52);lamp(3,1.1,-1.65)
end()
# Camera-space rod runs along local -Z. Crank and spool have independent pivots.
start('Grip')
for a,b,r,c in [(-.46,-.31,.022,leather),(-.31,-.293,.025,brass),(-.293,-.24,.024,ink),(-.24,-.227,.026,chrome),(-.227,-.02,.027,rope),(-.02,.018,.029,ink),(.018,.31,.025,leather)]:
 tube(c,(0,0,a),(0,0,b),r,n=24)
for j in range(17):
 z=-.031-j*.011
 tube(dark if j%4 else wood,(0,0,z),(0,0,z+.0014),.0273,n=20)
for j in range(8):ring(brass,(0,0,-.334-j*.012),(0,0,1),.022,.0011,16,4)
# Low profile baitcaster
box(coal,-.014,.026,-.182,.084,.043,.119,.013)
for s in [-1,1]:
 x=-.035+s*.052
 tube(ink,(x-.009,.063,-.18),(x+.009,.063,-.18),.059,n=32)
 for r in [.054,.039]:ring(brass,(x+s*.009,.063,-.18),(1,0,0),r,.0027,32)
 for j in range(6):
  a=j*pi/3;y=.063+sin(a)*.046;z=-.18+cos(a)*.046
  tube(chrome,(x,y,z),(x+s*.011,y,z),.003)
for a in [-.049,.049]:
 tube(chrome,(-.089,.063+a,-.154),(.024,.063+a,-.154),.004)
tube(iron,(-.111,.063,-.18),(.032,.063,-.18),.014,n=20)
path(chrome,[(-.082,.062,-.21),(-.059,.065,-.266),(-.017,.065,-.266),(.016,.062,-.21)],.004)
ring(iron,(-.037,.065,-.266),(0,0,1),.009,.002)
end()
start('Spool')
tube('4e9f91',(-.043,0,0),(.043,0,0),.037,n=32)
for i in range(27):
 x=-.041+i*.0031
 tube('abd0ac',(x,0,0),(x+.001,0,0),.0375,n=24)
for s in [-1,1]:tube(gold,(s*.04,0,0),(s*.044,0,0),.048,n=28)
end()
start('Crank')
for j in range(5):
 a=j*2*pi/5
 tube(ink,(0,0,0),(0,.03*cos(a),.03*sin(a)),.006,.003)
for s in [-1,1]:
 tube(chrome,(0,0,0),(-.012,.031*s,.057*s),.008,.006)
 tube(brass,(-.012,.031*s,.057*s),(-.062,.031*s,.057*s),.007)
 tube(coal,(-.018,.031*s,.057*s),(-.061,.031*s,.057*s),.013,.017,n=14)
tube(gold,(-.014,0,0),(.01,0,0),.013,n=12)
end()
start('GuideRing')
ring(chrome,(0,.022,0),(0,0,1),.013,.0023)
ring(ink,(0,.022,0),(0,0,1),.01,.0018)
for s in [-1,1]:
 tube(iron,(0,.006,s*.026),(0,.01,0),.002)
 tube(brass,(0,0,s*.026),(0,0,s*.049),.01)
end()
start('Glove')
tube('596545',(.197,-.16,.33),(.067,-.026,.055),.097,.062,n=16)
tube(ink,(.091,-.047,.097),(.063,-.021,.046),.069,.058,n=16)
oval(coal,.041,-.009,.006,.054,.056,.093)
for j in range(4):
 z=-.057+j*.031
 tube(coal,(.04,-.035,z),(-.021,-.038,z),.018)
 tube(leather,(-.021,-.038,z),(-.038,.002,z),.017)
 oval(skin,-.032,.01,z,.015,.019,.014)
tube(coal,(.052,.014,.036),(.017,.039,-.036),.024)
tube(skin,(.017,.039,-.036),(-.023,.037,-.069),.019,.014)
for j in range(4):
 z=-.057+j*.031
 oval('39474a',.017,-.034,z,.022,.019,.016)
 tube('947659',(-.036,-.018,z),(-.040,-.009,z),.017,.016)
for i in range(8):
 t=i/8
 tube('49563f',(.083+t*.1,-.04-t*.1,.09+t*.21),(.086+t*.1,-.043-t*.1,.097+t*.21),.068+t*.03,.066+t*.03,16)
box(iron,.057,.043,.024,.043,.012,.074,.005)
for i in range(3):box(brass,.057,.05,.007+.015*i,.029,.003,.004)
end()
start('Float')
oval(red,0,0,0,.041,.085,.041)
for y,c,r,h in [(-.101,ink,.009,.08),(.007,cream,.042,.026),(.056,gold,.034,.014),(.1,ink,.009,.081),(.15,flame,.016,.055)]:cyl(c,0,y,0,r,h)
end()
for who in ['Angler','Ranger']:
 start(who)
 player=who=='Angler'
 shirt='657058' if player else 'ca7035'
 vest=flame if player else '355352'
 for s in [-1,1]:
  x=.127*s
  box(leather,x,.088,.063,.185,.175,.331,.04)
  box(ink,x,.038,.069,.197,.054,.345,.018)
  tube('424b40',(x,.132,0),(x,.527,.035),.091,.107)
  tube('4e5645',(x,.527,.035),(x*.8,.945,0),.112,.136)
  box('38413b',x*1.69,.654,.021,.072,.195,.16,.022)
  box(khaki,x*1.69,.74,.021,.075,.032,.164)
 box(shirt,0,1.15,0,.454,.594,.302,.082)
 box(dark,0,.936,0,.48,.082,.338,.036)
 box(brass,0,.936,.17,.103,.057,.014)
 box(vest,0,1.22,-.16,.46,.476,.117,.044)
 for s in [-1,1]:
  x=.12*s
  box(vest,x,1.241,.164,.209,.469,.139,.045)
  box(ink,x,1.194,.245,.165,.133,.054,.017)
  box(khaki,x,1.234,.274,.151,.039,.013)
  box(cream,x,1.367,.239,.14,.038,.008)
  box(cream,x,1.338,-.22,.158,.048,.01)
  box(ink,x,1.437,-.01,.105,.072,.35,.027)
  tube(shirt,(.201*s,1.36,0),(.289*s,1.102,.116),.107,.088,n=14)
  tube(khaki,(.289*s,1.102,.116),(.29*s,1.075,.127),.094)
  hand=(s*.058,1.21+s*.065,.441) if player else (s*.165,1.017,.29)
  tube(skin,(.29*s,1.075,.127),hand,.073,.047)
  oval(coal if player else leather,*hand,.062,.07,.074)
  oval(skin,.138*s,1.612,.018,.026,.046,.022)
 cyl(skin,0,1.468,0,.092,.165)
 oval(skin,0,1.624,.012,.147,.186,.149,16)
 oval(dark,0,1.633,-.047,.153,.177,.123)
 oval(leather,0,1.525,.087,.114,.081,.08)
 oval(skin,0,1.59,.152,.032,.042,.038)
 for s in [-1,1]:
  oval(skin,.066*s,1.587,.114,.051,.041,.035)
  oval('744333',s*.018,1.566,.176,.007,.004,.006)
  oval('824735',.145*s,1.615,.025,.018,.026,.008)
  tube('48362a',(.13*s,1.614,.064),(.086*s,1.525,.123),.013,.018)
  for j in range(4):
   x=s*(.157+j*.014) if not player else j*.014-.02+s*.058
   y=1.21+s*.065 if player else 1.017
   z=.441 if player else .29
   tube(leather,(x,y-.024,z+.041),(x,y+.018,z+.057),.012,.011)
  tube('27332e',(.223*s,1.28,.116),(.223*s,1.29,.116),.053)
  for j in range(5):box(rope,.204*s,1.12+j*.043,.256,.009,.019,.008)
 oval('844737',0,1.535,.158,.043,.012,.012)
 box(dark,0,1.544,.166,.064,.009,.009)
 box(iron,0,1.642,.148,.213,.015,.022)
 for s in [-1,1]:
  box('142633',s*.066,1.638,.15,.114,.055,.029,.014)
  box('648c91',s*.066,1.65,.166,.082,.006,.005)
  tube(ink,(s*.123,1.642,.153),(s*.145,1.647,-.018),.009)
 cyl(khaki,0,1.725,.024,.263,.029,24)
 tube(khaki,(0,1.735,0),(0,1.874,0),.175,.148,n=20)
 cyl(dark,0,1.764,0,.173,.045,20)
 if player:
  tube(ink,(.087,1.064,.301),(-.304,1.986,2.37),.014,.003)
  tube(rope,(.087,1.064,.301),(-.007,1.286,.808),.023)
  tube(brass,(-.109,1.22,.61),(.032,1.22,.61),.062)
  box('364440',0,1.117,-.253,.317,.218,.126,.039)
  box(dark,0,1.182,-.32,.295,.061,.026)
 else:
  box(ink,0,1.083,.302,.25,.162,.103,.02)
  tube(iron,(0,1.09,.346),(0,1.09,.427),.069)
  tube(ink,(0,1.09,.427),(0,1.09,.436),.057)
 end()
start('Retrieve')
tube('596545',(-.375,-.26,.4),(-.112,-.049,.06),.083,.058,n=16)
tube(ink,(-.133,-.065,.08),(-.093,-.031,.042),.061,.052,n=14)
oval(coal,-.066,-.015,.025,.067,.05,.047)
for i in range(4):
 x=-.018-i*.019
 tube(coal,(x,-.024,.029),(x,-.026,-.014),.013)
 tube(skin,(x,-.026,-.014),(x,.009,-.027),.011)
for i in range(4):
 x=-.018-i*.019
 oval('384446',x,-.025,.022,.012,.014,.018)
 oval('bd8063',x,.01,-.025,.010,.011,.012)
for i in range(6):
 t=i/6
 tube('46513a',(-.14-t*.21,-.073-t*.16,.10+t*.27),(-.146-t*.21,-.078-t*.16,.108+t*.27),.064+t*.021,.062+t*.021,16)
tube(leather,(-.079,.008,.042),(-.045,.029,.012),.021)
tube(skin,(-.045,.029,.012),(-.019,.024,-.01),.016)
end()
start('Snag')
for i in range(6):
 a=i*pi/3+.4
 x,z=cos(a),sin(a)
 tube(dark,(x*1.47,-.39,z*1.18),(.6*x,.42,z*.57),.14,.094,7)
 tube(wood,(.6*x,.42,.57*z),(0,1.17,0),.095,.154,8)
tube('654632',(0,-.15,0),(-.16,1.48,.07),.39,.217)
tube('785038',(-.16,1.45,.07),(-.49,2.41,-.23),.21,.129)
for j in range(7):
 a=j*2*pi/7
 tube(wood,(-.49+.095*cos(a),2.39,-.23+.095*sin(a)),(-.51+.11*cos(a),2.48+.23*random.random(),-.24+.107*sin(a)),.046,.007,5)
for s in [-1,1]:
 path(wood,[(-.17,1.35,0),(s*.59,1.68,.17),(s*.81,2.02,.31)],.065)
 tube(dark,(s*.52,1.62,.17),(s*.99,1.73,.12),.052,.021)
 for i in range(8):
  a=i*2*pi/8
  oval('75844a',s*.82+.119*cos(a),2.01+.082*sin(a),.31+.1*sin(a),.125,.045,.055,6)
end()
start('Camp')
box(dark,0,.52,0,3.7,.27,3.1)
for s in [-1,1]:
 for x in [-1.62,1.62]:cyl(wood,x,.39,s*1.32,.108,1.04)
loft([[(x,.64,-1.24),(x,2.62,0),(x,.64,1.24)] for x in [-1.68,1.38]],'c37a34')
loft([[(x,.65,-.78),(x,2.37,0),(x,.65,.78)] for x in [1.378,1.39]],ink)
for x in [-1.6,1.41]:
 path(rope,[(x,.64,-1.28),(x,2.66,0),(x,.64,1.28)],.045)
 cyl(dark,x,1.68,0,.036,2.21)
case(1.44,.668,.87,.46,.34,.52)
lamp(1.57,.67,-.72)
cyl(iron,-1.49,2.5,-1.32,.029,4.1)
box(flame,-.99,4.22,-1.32,1,.45,.028)
end()
start('Counter')
box(dark,0,.541,0,3.25,1.08,1.48,.044)
for i in range(15):
 x=(i-7)*.213
 box(random.choice(boards),x,.58,.744,.206,.891,.061,.009)
for y in [.13,.98]:
 box(brass,0,y,.781,3.25,.037,.028)
 for x in [-1.45,-.74,0,.74,1.45]:tube(ink,(x,y,.78),(x,y,.81),.017)
box(wood,0,1.087,0,3.5,.126,1.7,.033)
for x in [-1.48,1.48]:box(jade,x,.62,.775,.112,1.05,.059)
lamp(-1.4,1.15,.39)
end()
start('Awards')
for i,c in enumerate([chrome,brass,wood]):
 x=(i-1)*.83;h=.32 if i==1 else .22
 box(dark,x,.073,0,.56,.146,.4,.03)
 box(c,x,.08,.205,.37,.061,.013)
 cyl(c,x,.14+h*.5,0,.047,h)
 tube(c,(x,.14+h,0),(x,.34+h,0),.072,.182,n=16)
 for s in [-1,1]:ring(c,(x+s*.152,h+.271,0),(0,0,1),.071,.016)
end()
start('Lab')
for i in range(6):
 x=(i-2.5)*.39
 cyl([sea,'a8712c','6c8772'][i%3],x,.216,0,.149,.428,16)
 cyl(cream,x,.224,0,.15,.179,16)
 cyl(ink,x,.447,0,.154,.055,16)
 box(red,x,.24,.15,.121,.025,.009)
end()
start('Bench')
for x in [-1.02,.96]:
 cyl(dark,x,.43,0,.04,.85)
 box(wood,x,.86,0,.14,.075,.27)
for i in range(3):
 y=.278+i*.25
 tube([jade,red,coal][i],(-1.38,y,0),(1.38,y,0),.031,.008)
 tube(rope,(-1.38,y,0),(-.82,y,0),.044)
 tube(brass,(-.68,y+.058,0),(-.68,y+.058,.116),.09)
 ring(ink,(-.68,y+.058,.116),(0,0,1),.082,.012)
end()
start('Desk')
box(ink,0,.046,0,.68,.092,.44,.026)
cyl(iron,0,.18,0,.06,.28)
box(coal,0,.56,0,1.32,.744,.117,.029)
box('296064',0,.56,.061,1.22,.645,.012)
for i in range(7):
 box(sea,-.23,.76-i*.064,.072,.49-i*.044,.022,.007)
for i in range(9):
 h=.078+.31*abs(sin(i*1.7))
 box(gold,.11+i*.049,.33+h*.5,.072,.027,h,.007)
box(ink,0,.036,.496,.97,.057,.314,.018)
for i in range(4):box(iron,0,.067,.41+.056*i,.89,.04,.034)
case(.94,0,.14,.34,.35,.35)
end()
start('Stores')
case(.56,0,0,.89,.41,.52);case(.56,.45,0,.68,.28,.42,red)
coil(-.27,.015,.27)
cyl(wood,-.88,.327,0,.267,.65)
for h in [.07,.31,.57]:cyl(coal,-.88,h,0,.275,.045)
end()

# Open-front river settlement. Units are metres. All assets use local origins.
for wall,paint,roof in [('Dispensary','b5b397','51625c'),('Market','a66639','86432e'),('Lodge','876147','354d51')]:
 start(wall)
 for i in range(22):
  x=i*.258-2.71
  box(random.choice(boards),x,.036,-.46,.254,.074,5.43)
  box(random.choice([paint,paint,wood]),x,1.56,-3.12,.247,3,.1)
 for s in [-1,1]:
  for z in [-3,-.85,1.64]:
   box(dark,2.77*s,1.67,z,.18,3.33,.19,.015)
   box(cream,2.77*s,.25,z,.22,.41,.22)
  for j in range(14):
   if 5<=j<11:continue
   box(paint,s*2.74,.158+j*.207,-1.93,.134,.198,2.46)
  for z in [-2.79,-2.34,-1.87,-1.4,-.94]:box(dark,s*2.74,1.68,z,.145,1.42,.036)
  path(dark,[(-2.8,2.94,s*1.67-.78),(2.8,2.94,s*1.67-.78)],.106)
  for i in range(23):
   x=(i+.5)*.141*s;y=4.15-.35*abs(x)
   box(roof,x,y,-.47,.152,.09,6.38)
   box(iron,x,y+.056,-.47,.024,.032,6.38)
  for z in [-3.03,.02,1.74]:
   tube(wood,(s*3.23,2.94,z),(0,4.08,z),.09)
 box(dark,0,2.9,1.71,5.81,.46,.125)
 box(wood,0,.51,-1.26,4.45,.93,.72)
 for i in range(16):box(random.choice(boards),-2.076+i*.276,.55,-.89,.265,.91,.042)
 box(dark,0,1.062,-1.26,4.68,.124,.91,.024)
 for h in [1.28,1.88,2.44]:
  box(wood,0,h,-2.86,4.36,.09,.44)
  for i in range(11):
   x=-1.8+i*.36
   c=random.choice([sea,cream,rope,red,iron,leather])
   if wall=='Dispensary':
    cyl(c,x,h+.194,-2.81,.094,.31)
    cyl(cream,x,h+.357,-2.81,.089,.046)
   else:box(c,x,h+.21,-2.79,.31,.329,.29,.01)
 lamp(-1.86,1.13,-1.23)
 if wall=='Dispensary':
  for w,h in [(.62,.17),(.17,.62)]:box(red,2.66,2.1,1.76,w,h,.06)
 elif wall=='Market':
  for i in range(14):
   x=i*.415-2.7
   box(cream if i%2 else red,x,2.55,1.78,.417,.29,.066)
  case(1.33,1.13,-1.21)
 else:coil(1.47,1.148,-1.17)
 end()
start('Kapok')
tube(dark,(0,-.36,0),(.15,3.33,.21),.369,.17)
for i in range(11):
 a=i*2.4;z=sin(a);x=cos(a);y=random.uniform(3.28,5.6)
 tube(wood,(.09,2,.14),(x*1.54,y,z*1.54),.121,.042,7)
 for j in range(5):
  oval(random.choice(['35442a','50612f','68713c','203d2e']),x*1.6+random.uniform(-.81,.81),y+random.uniform(-.23,.34),z*1.6+random.uniform(-.81,.81),.95,.45,.7,6)
end()
start('Awning')
for x in [-3,3]:cyl(dark,x,1.96,0,.07,4.06)
for i in range(17):
 x=-3+i*.375;y=3.84-.62*sin(i*pi/16)
 if i:path(rope,[(x-.375,3.84-.62*sin((i-1)*pi/16),0),(x,y,0)],.014)
 if i<16:add([(x,y,0),(x+.321,y,0),(x+.19,y-.34,.041)],[(0,1,2),(2,1,0)],[flame,cream,sea,brass][i%4])
end()

# Packed indexed triangles retain per-face material IDs without a runtime importer.
with open('riverkit.bin','wb') as f:f.write(gzip.compress(json.dumps(kit,separators=(',',':')).encode(),mtime=0))
print('RIVERKIT',[(k,len(t)) for k,(_,v,t) in kit.items()])
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath('//Soundings-Riverkit.blend') if bpy.data.filepath else __import__('os').path.abspath('Soundings-Riverkit.blend'),compress=True)
