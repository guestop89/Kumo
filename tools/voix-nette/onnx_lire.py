import struct,numpy as np
def rv(b,i):
    r=s=0
    while 1:
        c=b[i];i+=1;r|=(c&127)<<s;s+=7
        if c<128:return r,i
def msg(b):
    i=0;o={}
    while i<len(b):
        k,i=rv(b,i);f,w=k>>3,k&7
        if w==0:v,i=rv(b,i)
        elif w==1:v=b[i:i+8];i+=8
        elif w==2:n,i=rv(b,i);v=b[i:i+n];i+=n
        elif w==5:v=b[i:i+4];i+=4
        o.setdefault(f,[]).append(v)
    return o
def sg(v): return v-(1<<64) if v>=1<<63 else v
def ints(l):
    r=[]
    for v in l:
        if isinstance(v,int): r.append(sg(v))
        else:
            i=0
            while i<len(v): x,i=rv(v,i); r.append(sg(x))
    return r
T={1:np.float32,7:np.int64,6:np.int32,9:np.bool_,11:np.float64}
def tensor(b):
    m=msg(b);d=ints(m.get(1,[]));t=m[2][0]
    if 9 in m:a=np.frombuffer(m[9][0],T[t])
    elif 4 in m:a=np.frombuffer(b''.join(m[4]),np.float32)
    elif 7 in m:a=np.array(ints(m[7]))
    else:a=np.zeros(0,T[t])
    return m.get(8,[b''])[0].decode(),a.reshape(d)
def attr(b):
    m=msg(b);n=m[1][0].decode();t=m.get(20,[0])[0]
    if t==1:v=struct.unpack('<f',m[2][0])[0]
    elif t==2:v=sg(m[3][0])
    elif t==3:v=m[4][0].decode()
    elif t==4:v=tensor(m[5][0])[1]
    elif t==7:v=ints(m.get(8,[]))
    elif t==8:v=[x.decode() for x in m.get(9,[])]
    else:v=('?',t)
    return n,v
def load(p):
    g=msg(msg(open(p,'rb').read())[7][0])
    W=dict(tensor(x) for x in g.get(5,[]))
    N=[]
    for x in g[1]:
        m=msg(x);N.append(dict(op=m[4][0].decode(),i=[a.decode() for a in m.get(1,[])],o=[a.decode() for a in m[2]],a=dict(attr(y) for y in m.get(5,[]))))
    io=[[msg(y)[1][0].decode() for y in g[k]] for k in (11,12)]
    return W,N,io
if __name__=='__main__':
    import sys
    W,N,io=load(sys.argv[1]);print(io)
    for n in N:
        if n['op']=='Constant':
            W[n['o'][0]]=list(n['a'].values())[0];
    for n in N:
        if n['op'] in('Constant',):continue
        print(n['op'],[ (x[-28:]+str(W[x].shape)+(str(W[x].tolist()) if W[x].size<9 else '')) if x in W else x[-34:] for x in n['i']],'->',[x[-34:] for x in n['o']],{k:v for k,v in n['a'].items()} if n['a'] else '')
