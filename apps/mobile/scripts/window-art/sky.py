import bpy, math, sys
W,H,SPP,OUT=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene; s.render.engine="CYCLES"; c=s.cycles; c.samples=SPP; c.use_denoising=True; c.max_bounces=12; c.volume_bounces=6; c.volume_step_rate=1.0; c.volume_max_steps=256
try: c.volume_unbiased=False
except Exception: pass
s.render.threads_mode="AUTO"; s.render.resolution_x=W; s.render.resolution_y=H; s.render.resolution_percentage=100
s.view_settings.view_transform="AgX"; s.view_settings.look="AgX - Medium High Contrast"; s.view_settings.exposure=0.0
w=bpy.data.worlds.new("w"); s.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes["Background"]
g=nt.nodes.new("ShaderNodeTexGradient"); tc=nt.nodes.new("ShaderNodeTexCoord"); sep=nt.nodes.new("ShaderNodeSeparateXYZ"); r=nt.nodes.new("ShaderNodeValToRGB"); mp=nt.nodes.new("ShaderNodeMapRange")
nt.links.new(tc.outputs["Generated"],sep.inputs[0]); nt.links.new(sep.outputs[2],mp.inputs[0]); mp.inputs[1].default_value=-0.12; mp.inputs[2].default_value=0.75
nt.links.new(mp.outputs[0],r.inputs[0]); e=r.color_ramp.elements
e[0].position=0.0; e[0].color=(1.0,0.60,0.34,1); e[1].position=1.0; e[1].color=(0.03,0.16,0.46,1)
for pos,col in ((0.15,(1.0,0.60,0.33,1)),(0.24,(1.0,0.72,0.52,1)),(0.36,(0.62,0.70,0.78,1)),(0.55,(0.18,0.44,0.74,1))):
    x=e.new(pos); x.color=col
nt.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.25
sun=bpy.data.lights.new("sun","SUN"); sun.energy=9; sun.angle=math.radians(1.2); sun.color=(1.0,0.72,0.44); so=bpy.data.objects.new("sun",sun); s.collection.objects.link(so)
# low, ahead and to the left: clouds are lit from behind, so their edges glow
import mathutils
d=mathutils.Vector((0.17,-1.0,-0.16)).normalized(); so.rotation_euler=d.to_track_quat("-Z","Y").to_euler()
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,46,-3.4)); box=bpy.context.object; box.scale=(90,88,5.6)
m=bpy.data.materials.new("cloud"); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); o=n.new("ShaderNodeOutputMaterial"); v=n.new("ShaderNodeVolumePrincipled"); l.new(v.outputs[0],o.inputs["Volume"])
t=n.new("ShaderNodeNewGeometry"); vm=n.new("ShaderNodeVectorMath"); vm.operation="MULTIPLY"; vm.inputs[1].default_value=(1,0.8,1.25); l.new(t.outputs["Position"],vm.inputs[0])
big=n.new("ShaderNodeTexNoise"); big.inputs["Scale"].default_value=0.17; big.inputs["Detail"].default_value=2; l.new(vm.outputs[0],big.inputs["Vector"])
fine=n.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value=0.62; fine.inputs["Detail"].default_value=9; fine.inputs["Roughness"].default_value=0.6; l.new(vm.outputs[0],fine.inputs["Vector"])
sp=n.new("ShaderNodeSeparateXYZ"); l.new(t.outputs["Position"],sp.inputs[0]); hz=n.new("ShaderNodeMapRange"); hz.inputs[1].default_value=-5.2; hz.inputs[2].default_value=-0.9; hz.inputs[3].default_value=0.34; hz.inputs[4].default_value=-0.34; l.new(sp.outputs[2],hz.inputs[0])
a=n.new("ShaderNodeMath"); a.operation="MULTIPLY"; a.inputs[1].default_value=0.62; l.new(big.outputs[0],a.inputs[0])
b=n.new("ShaderNodeMath"); b.operation="MULTIPLY"; b.inputs[1].default_value=0.55; l.new(fine.outputs[0],b.inputs[0])
ab=n.new("ShaderNodeMath"); l.new(a.outputs[0],ab.inputs[0]); l.new(b.outputs[0],ab.inputs[1]); abc=n.new("ShaderNodeMath"); l.new(ab.outputs[0],abc.inputs[0]); l.new(hz.outputs[0],abc.inputs[1])
mr=n.new("ShaderNodeMapRange"); mr.inputs[1].default_value=0.56; mr.inputs[2].default_value=0.68; mr.inputs[3].default_value=0; mr.inputs[4].default_value=3.2; l.new(abc.outputs[0],mr.inputs[0]); l.new(mr.outputs[0],v.inputs["Density"]); v.inputs["Color"].default_value=(0.97,0.97,0.98,1); v.inputs["Anisotropy"].default_value=0.45
box.data.materials.append(m)
cam=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cam); s.collection.objects.link(co); s.camera=co; cam.sensor_fit="VERTICAL"; cam.angle=math.radians(58); co.location=(0,0,0.55); co.rotation_euler=(math.radians(90-5),0,0); cam.clip_end=500

if len(sys.argv)>5:
    box.hide_render=True; s.render.film_transparent=True
    def mat(n,c,r,me=0.0,coat=0.4):
        m=bpy.data.materials.new(n); m.use_nodes=True; q=m.node_tree; p=q.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value=(*c,1); p.inputs["Metallic"].default_value=me; p.inputs["Coat Weight"].default_value=coat
        g=q.nodes.new("ShaderNodeNewGeometry"); t=q.nodes.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value=9; t.inputs["Detail"].default_value=8; q.links.new(g.outputs["Position"],t.inputs["Vector"]); mr=q.nodes.new("ShaderNodeMapRange"); mr.inputs[3].default_value=r-0.1; mr.inputs[4].default_value=r+0.12; q.links.new(t.outputs[0],mr.inputs[0]); q.links.new(mr.outputs[0],p.inputs["Roughness"]); return m
    white=mat("wh",(0.72,0.73,0.75),0.34,0.25); red=mat("rd",(0.45,0.02,0.06),0.3); dark=mat("dk",(0.05,0.055,0.06),0.5)
    import math as M
    def foil(x,yc,z,ch,th,N=16):
        up=[];lo=[]
        for i in range(N+1):
            u=i/N; t=th*ch*5*(0.2969*M.sqrt(u)-0.126*u-0.3516*u*u+0.2843*u**3-0.1036*u**4); up.append((x,yc+(u-0.35)*ch,z+t*1.25)); lo.append((x,yc+(u-0.35)*ch,z-t*0.7))
        return up+lo[::-1][1:-1]
    def skin(secs,m,name):
        vs=[];fs=[];n=len(secs[0])
        for q in secs: vs+=q
        for j in range(len(secs)-1):
            for i in range(n): k=(i+1)%n; fs.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
        fs.append(tuple(range(n))); fs.append(tuple((len(secs)-1)*n+i for i in range(n))[::-1]); me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.materials.append(m); o=bpy.data.objects.new(name,me); s.collection.objects.link(o)
        for p in me.polygons: p.use_smooth=len(p.vertices)==4
        return o
    # root is off to the right and close, tip ahead to the left and far
    A=(4.9,5.0,-2.5); Bp=(-0.35,10.4,-1.75); secs=[]
    for i in range(9):
        t=i/8; x=A[0]+(Bp[0]-A[0])*t; y=A[1]+(Bp[1]-A[1])*t; z=A[2]+(Bp[2]-A[2])*t+0.25*t*t; secs.append(foil(x,y,z,4.2*(1-t)+1.25*t,0.13))
    skin(secs,white,"wing")
    tip=[]; x,y,z=Bp[0],Bp[1],Bp[2]+0.25
    for i in range(7):
        t=i/6; tip.append([(px-0.12*t-0.42*t*t,py+0.35*t+(py-y)*(-0.42*t),z+(pz-z)*(1-0.55*t)+1.15*t) if t>0 else (px,py,pz) for (px,py,pz) in foil(x,y,z,1.25,0.13)])
    skin(tip,red,"tip")
    for f in (0.35,0.62):
        t0,t1=0.02,0.86; pts=[]
        for t in (t0,t1): pts.append((A[0]+(Bp[0]-A[0])*t,A[1]+(Bp[1]-A[1])*t+(f)*(4.2*(1-t)+1.25*t),A[2]+(Bp[2]-A[2])*t+0.25*t*t+0.055*(4.2*(1-t)+1.25*t)*(1-f)*1.2))
        cu=bpy.data.curves.new("ln","CURVE"); cu.dimensions="3D"; cu.bevel_depth=0.012; sp=cu.splines.new("POLY"); sp.points.add(1)
        for p,q in zip(sp.points,pts): p.co=(*q,1)
        cu.materials.append(dark); s.collection.objects.link(bpy.data.objects.new("ln",cu))
    # light thrown back up by the clouds
    li=bpy.data.lights.new("b","AREA"); li.energy=900; li.size=14; li.color=(1.0,0.9,0.8); o=bpy.data.objects.new("b",li); o.location=(1,8,-9); o.rotation_euler=(M.radians(180),0,0); s.collection.objects.link(o)
    s.render.image_settings.color_mode="RGBA"
if len(sys.argv)<=5: s.render.image_settings.color_mode="RGB"
s.render.filepath=OUT; s.render.image_settings.file_format="PNG"; bpy.ops.render.render(write_still=True)
