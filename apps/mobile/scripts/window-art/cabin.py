"""The cabin wall and its window, lit twice: shade down, and sun coming in. The opening is 1 wide."""
import bpy, math, sys, mathutils
SCALE,SPP,OUT=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; WHAT=sys.argv[4].split(",")
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene; s.render.engine="CYCLES"; cy=s.cycles; cy.samples=SPP; cy.use_denoising=True; cy.max_bounces=10; cy.diffuse_bounces=6
s.render.film_transparent=True; s.view_settings.view_transform="AgX"; s.view_settings.look="AgX - Medium High Contrast"; s.view_settings.exposure=0.3
VW,VH=2.5,4.4; D=4.0
s.render.resolution_x=int(VW*SCALE); s.render.resolution_y=int(VH*SCALE)
cam=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cam); s.collection.objects.link(co); s.camera=co; cam.sensor_fit="VERTICAL"; cam.angle=2*math.atan(VH/2/D); co.location=(0,-D,0); co.rotation_euler=(math.radians(90),0,0)
w=bpy.data.worlds.new("w"); s.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(0.70,0.74,0.84,1); w.node_tree.nodes["Background"].inputs[1].default_value=0.30

def pbr(name,col,rough,coat=0,sss=0,grain=0.0,gscale=600,scuff=0.0,var=0.04,trans=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; p=n["Principled BSDF"]
    g=n.new("ShaderNodeNewGeometry"); a=n.new("ShaderNodeTexNoise"); a.inputs["Scale"].default_value=2.2; a.inputs["Detail"].default_value=5; l.new(g.outputs["Position"],a.inputs["Vector"])
    mix=n.new("ShaderNodeMix"); mix.data_type="RGBA"; mix.inputs[6].default_value=(*[c*(1-var*2) for c in col],1); mix.inputs[7].default_value=(*[min(1,c*(1+var)) for c in col],1); l.new(a.outputs[0],mix.inputs[0]); l.new(mix.outputs[2],p.inputs["Base Color"])
    # scuffs: long thin streaks where the finish has worn
    vm=n.new("ShaderNodeVectorMath"); vm.operation="MULTIPLY"; vm.inputs[1].default_value=(3,3,46); l.new(g.outputs["Position"],vm.inputs[0]); st=n.new("ShaderNodeTexNoise"); st.inputs["Scale"].default_value=2.4; st.inputs["Detail"].default_value=8; l.new(vm.outputs[0],st.inputs["Vector"])
    mr=n.new("ShaderNodeMapRange"); mr.inputs[1].default_value=0.60; mr.inputs[2].default_value=0.72; mr.inputs[3].default_value=rough; mr.inputs[4].default_value=max(0.05,rough-scuff); l.new(st.outputs[0],mr.inputs[0]); l.new(mr.outputs[0],p.inputs["Roughness"])
    p.inputs["Coat Weight"].default_value=coat; p.inputs["Coat Roughness"].default_value=0.12
    if sss: p.inputs["Subsurface Weight"].default_value=sss; p.inputs["Subsurface Radius"].default_value=(0.06,0.035,0.02); p.inputs["Subsurface Scale"].default_value=0.5
    if grain:
        f=n.new("ShaderNodeTexNoise"); f.inputs["Scale"].default_value=gscale; f.inputs["Detail"].default_value=3; l.new(g.outputs["Position"],f.inputs["Vector"]); b=n.new("ShaderNodeBump"); b.inputs["Strength"].default_value=grain; b.inputs["Distance"].default_value=0.004; l.new(f.outputs[0],b.inputs["Height"]); l.new(b.outputs[0],p.inputs["Normal"])
    if trans:
        t=n.new("ShaderNodeBsdfTranslucent"); t.inputs[0].default_value=(1.0,0.78,0.52,1); ms=n.new("ShaderNodeMixShader"); ms.inputs[0].default_value=trans; l.new(p.outputs[0],ms.inputs[1]); l.new(t.outputs[0],ms.inputs[2]); l.new(ms.outputs[0],n["Material Output"].inputs["Surface"])
    return m
wallm=pbr("wall",(0.60,0.545,0.485),0.6,grain=0.35,gscale=95,scuff=0.22,var=0.05)
bez=pbr("bezel",(0.80,0.76,0.70),0.34,coat=0.35,sss=0.12,grain=0.05,gscale=240,scuff=0.2)
rev=pbr("reveal",(0.70,0.675,0.63),0.42,coat=0.15,sss=0.15,grain=0.06,gscale=240,scuff=0.15)
sh=pbr("shade",(0.60,0.565,0.52),0.55,sss=0.1,grain=0.25,gscale=150,scuff=0.2,trans=0.20)
red=pbr("tab",(0.50,0.03,0.075),0.36,coat=0.5,grain=0.04,scuff=0.1)
gap=pbr("gap",(0.05,0.05,0.055),0.8)

def ring(o,y,W=1.0,Hh=1.42,R=0.42,N=26,cx=0):
    W+=2*o; Hh+=2*o; R=max(0.02,R+o); pts=[]
    for k,(sx,sz) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        for i in range(N):
            a=math.pi/2*(k+i/(N-1)); pts.append((cx+sx*(W/2-R)+R*math.cos(a),y,sz*(Hh/2-R)+R*math.sin(a)))
    return pts
def loft(name,prof,mat,cx=0):
    vs=[];fs=[]; rs=[ring(o,y,cx=cx) for o,y in prof]; n=len(rs[0])
    for r in rs: vs+=r
    for j in range(len(rs)-1):
        for i in range(n):
            k=(i+1)%n; fs.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.update(); ob=bpy.data.objects.new(name,me); s.collection.objects.link(ob); me.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    ss=ob.modifiers.new("s","SUBSURF"); ss.levels=ss.render_levels=2; return ob
def plate(name,x0,x1,z0,z1,y,mat,holes=(),depth=0.02,bev=0.012):
    cu=bpy.data.curves.new(name,"CURVE"); cu.dimensions="2D"; cu.fill_mode="BOTH"; cu.extrude=depth; cu.bevel_depth=bev; cu.bevel_resolution=4
    def poly(pts):
        sp=cu.splines.new("POLY"); sp.points.add(len(pts)-1); sp.use_cyclic_u=True
        for p,(a,b) in zip(sp.points,pts): p.co=(a,b,0,1)
    poly([(x0,z0),(x1,z0),(x1,z1),(x0,z1)])
    for h in holes: poly([(p[0],p[2]) for p in ring(0.10,0,cx=h)])
    cu.materials.append(mat); ob=bpy.data.objects.new(name,cu); s.collection.objects.link(ob); ob.rotation_euler=(math.radians(90),0,0); ob.location=(0,y,0); return ob
P=1.50
front=[plate("mid",-4,4,-1.16,1.16,0.02,wallm,holes=(-P,0,P)),plate("up",-4,4,1.185,4,0.02,wallm),plate("low",-4,4,-4,-1.185,0.02,wallm),plate("back",-6,6,1.0,1.4,0.10,gap),plate("back2",-6,6,-1.4,-1.0,0.10,gap)]
B=[(0.170,0.012),(0.166,-0.010),(0.150,-0.036),(0.120,-0.052),(0.080,-0.054),(0.042,-0.044),(0.014,-0.022),(0.000,0.010),(0.002,0.05)]
T=[(0.42,0.075),(0.012,0.075),(0.000,0.082),(-0.010,0.10),(-0.030,0.17),(-0.050,0.25),(-0.062,0.315),(-0.074,0.330),(-0.074,0.36)]
front+=[loft("bz",B,bez)]; reveal=[loft("tn",T,rev)]
for x in (-P,P): front+=[loft("bz",B,bez,cx=x),loft("tn",[(0.10,0.075)]+T[1:],rev,cx=x)]
def shade(cx,z,name):
    o=[plate(name,cx-0.56,cx+0.56,z-0.78,z+0.78,0.40,sh,depth=0.012,bev=0.006)]
    for i in range(1,9): o.append(plate(name+"r",cx-0.56,cx+0.56,z-0.78+i*0.173-0.004,z-0.78+i*0.173+0.004,0.392,sh,depth=0.012,bev=0.008))
    o.append(plate(name+"l",cx-0.56,cx+0.56,z-0.78,z-0.70,0.375,sh,depth=0.022,bev=0.014)); o.append(plate(name+"t",cx-0.115,cx+0.115,z-0.655,z-0.605,0.375,red,depth=0.02,bev=0.02)); return o
for x in (-P,P): front+=shade(x,0.0,"sn")
main=shade(0,0.0,"sm")
def area(loc,to,size,power,col,sy=None):
    li=bpy.data.lights.new("a","AREA"); li.energy=power; li.color=col; li.size=size
    if sy: li.shape="RECTANGLE"; li.size_y=sy
    o=bpy.data.objects.new("a",li); s.collection.objects.link(o); o.location=loc; o.rotation_euler=(mathutils.Vector(to)-mathutils.Vector(loc)).to_track_quat("-Z","Y").to_euler(); o.visible_camera=False; return o
# Cabin: one cool strip light overhead, as in a real aisle. Everything warm comes through the window.
cab=area((0.3,-2.2,3.4),(0,0,0.3),2.6,50,(0.86,0.91,1.0),0.5); bounce=area((0.9,-3.2,-1.6),(0,0,-0.2),2.4,0,(1.0,0.74,0.48))
out=area((0.2,3.2,0.7),(0,0,0),5.0,150,(0.72,0.86,1.0)); warm=area((-0.2,2.6,-1.4),(0,0,0),3.2,52,(1.0,0.70,0.44))
su=bpy.data.lights.new("sun","SUN"); su.energy=11; su.angle=math.radians(0.9); su.color=(1.0,0.70,0.42); sun=bpy.data.objects.new("sun",su); s.collection.objects.link(sun); sun.rotation_euler=mathutils.Vector((-0.46,-1.0,-0.50)).to_track_quat("-Z","Y").to_euler()
def see(obs,on):
    for o in obs: o.visible_camera=on
def there(obs,on):
    for o in obs: o.hide_render=not on
def shot(name):
    s.render.filepath=f"{OUT}/{name}.png"; s.render.image_settings.file_format="PNG"; s.render.image_settings.color_mode="RGBA"; bpy.ops.render.render(write_still=True); print("DONE",name,flush=True)
if "dim" in WHAT: there(main,True); see(main,False); see(front,True); see(reveal,False); shot("front-dim"); see(front,False); see(reveal,True); shot("reveal-dim")
if "lit" in WHAT: there(main,False); cab.data.energy=26; bounce.data.energy=17; w.node_tree.nodes["Background"].inputs[1].default_value=0.17; su.energy=17; see(front,True); see(reveal,False); shot("front-lit"); see(front,False); see(reveal,True); shot("reveal-lit")
cab.data.energy=50; bounce.data.energy=0; su.energy=11; w.node_tree.nodes["Background"].inputs[1].default_value=0.30
if "shade" in WHAT: there(main,True); see(main,True); see(front,False); see(reveal,False); shot("shade")
