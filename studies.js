// Wire studies share the slide transition's row and column indices.
function sampleCaseStudy(kind, time, hand, buffer, rows, columns, mobileAspect) {
  const phase = .5 + .5 * Math.sin(time);
  const control = .18 * (phase - .5) + .82 * hand;
  const tau = Math.PI * 2;
  const iso = (x, y, z) => [325 + .98 * x - .58 * y, 817 + .105 * x + .32 * y - .92 * z];
  const loop = (x, y, z, w, d) => [
    iso(x-w,y-d,z), iso(x+w,y-d,z), iso(x+w,y+d,z), iso(x-w,y+d,z), iso(x-w,y-d,z)
  ];
  const curve = (steps, fn) => Array.from({length: steps + 1}, (_, i) => fn(i / steps));
  const wide = ['arcade', 'echo', 'syllabus', 'archive'].includes(kind);
  function stroke(r) {
    switch (kind) {
      case 'loft':
      case 'towers': {
        const triple = kind === 'towers';
        const i = triple ? Math.floor(r / 10) : 0;
        const lane = triple ? r % 10 : r;
        const sides = triple ? 4 + i : 8;
        const height = triple ? [124,182,150][i] : 165;
        function shell(t, angle) {
          const radius = (triple ? 58 : 104) * (1 - .30 * Math.sin(t * Math.PI));
          const a = angle + t*(.55+control*1.6) + i*.35;
          return iso((triple ? (i-1)*150 : 0) + radius*Math.cos(a),radius*.78*Math.sin(a),t*height);
        }
        const floors = triple ? 7 : 22;
        if (lane < floors) return curve(sides, u => shell(lane/(floors-1),u*tau));
        return curve(16, t => shell(t,(lane-floors)*tau/sides));
      }
      case 'facade': {
        const bay = 33 + control * 7;
        if (r < 16) {
          const x = (r - 7.5) * bay, head = 122 + (r % 2)*10;
          return [iso(x,0,0),iso(x,0,head),iso(x,36,head)];
        }
        const level = Math.floor((r-16)/2)*21 + (r%2)*4;
        return [iso(-7.5*bay,0,level),iso(7.5*bay,0,level),iso(7.5*bay,36,level)];
      }
      case 'explode': {
        const deck = Math.floor(r/5), inset = r%5;
        const gap = 24 + control * 20;
        return loop(0,0,5 + deck*gap + inset*1.7,167-inset*4,71-inset*3);
      }
      case 'dome': {
        const h = 143 + control*44;
        const profile = t => Math.cos(t*Math.PI/2) * (1+.10*Math.sin(t*Math.PI));
        const surface = (a,t) => iso(132*profile(t)*Math.cos(a),132*profile(t)*Math.sin(a),40+h*t);
        if (r < 16) return curve(28,t => surface(r*tau/16,t));
        if (r < 26) return curve(40,u => surface(u*tau,(r-16)/11));
        return curve(40,u=>iso(127*Math.cos(u*tau),127*Math.sin(u*tau),5+(r-26)*9));
      }
      case 'portico': {
        if (r < 24) {
          const bay = Math.floor(r/3);
          // Adjacent shafts coincide at integer counts and separate continuously in between.
          const count = 6 + hand*4, low = Math.floor(count);
          const position = n => Math.round(bay*(n-1)/7)/(n-1);
          const slot = position(low) + (count-low)*(position(low+1)-position(low));
          const x = (slot-.5)*(336+control*26);
          const edge = (r%3-1)*6;
          return [iso(x+edge*1.45,-10,0),iso(x+edge,-10,8),iso(x+edge*.77,-10,96),iso(x+edge*1.65,-10,101)];
        }
        const end = (336+control*26)/2+18, z=102+(r-24)*3.2;
        if (r > 26) return [iso(-end,-10,z),iso(0,-10,z+38),iso(end,-10,z),iso(-end,-10,z)];
        return loop(0,0,z,end,12);
      }
      case 'sequence': {
        const shot = Math.floor(r/10), t = r%10/9, x = (shot-1)*157, yaw = (shot-1)*(.35+control*.38);
        return curve(4,k => {
          const local = [[-53,0],[53,0],[53,87],[-53,87],[-53,0]][Math.round(k*4)];
          return iso(x+local[0]*Math.cos(yaw), local[0]*Math.sin(yaw)+t*60, local[1]+t*20);
        });
      }
      case 'villa': {
        if (r < 12) {
          const x=(r%6-2.5)*55, y=Math.floor(r/6)*75-36;
          return [iso(x,y,0),iso(x,y,44)];
        }
        if (r < 23) {
          const z=[46,49,53,64,69,77,91,95,101,109,113][r-12];
          return loop(0,0,z,160,63);
        }
        const edge=(r-26)*4, rise=55 + control*18;
        return [iso(-132,67+edge,7),iso(-8,67+edge,rise),iso(87,15+edge,2*rise-3)];
      }
      case 'city': {
        const block = Math.floor(r/3), z = r%3 * (15+(block*31%39))*(1+control*.38);
        const x=(block%5-2)*74, y=(Math.floor(block/5)-.5)*92, half=26+(block%3)*3;
        const deck=loop(x,y,z,half,27);
        if (r%3===2) deck.push(iso(x-half,y-27,0));
        return deck;
      }
      case 'masonry':
      case 'arcade': {
        const module = Math.floor(r/2), arch = kind === 'arcade';
        const a = module*Math.PI/15, b=a+Math.PI/15-.014;
        const shift=(.5+control)* (module===7 ? 27 : 6);
        const point = (angle, radius) => arch
          ? [800+Math.cos(angle)*(620+radius*2.7),815-Math.sin(angle)*(515+radius*2.1)-shift+r%2*4]
          : iso(Math.cos(angle)*radius,r%2*39,Math.sin(angle)*radius+shift);
        return [point(a,119),point(a,157),point(b,157),point(b,119),point(a,119)];
      }
      case 'echo': {
        const side = r%2 ? 1 : -1, index = Math.floor(r/2);
        return curve(36,u => {
          const a = (u-.5)*2.5;
          return [800+side*(860-(220-index*10)*Math.cos(a)), 480+(335+index*6)*Math.sin(a+control*.16)];
        });
      }
      case 'syllabus': {
        const step=Math.floor(r/4), trail=r%4;
        return curve(24,u=>[(-.05+(step+u)/8)*1770,870-35*Math.sin((step+u)*.88+control*.55)+trail*4-26*Math.sin(Math.PI*u)]);
      }
      case 'archive': {
        const side=r%2 ? 1 : -1, page=Math.floor(r/2), lift=page*(7+control*4);
        const x=800+side*670;
        return [[x-side*148,644-lift],[x+side*25,598-lift],[x+side*174,637-lift],[x+side*1,687-lift],[x-side*148,644-lift]];
      }
    }
  }

  for (let r=0; r<rows; r++) {
    const points=stroke(r);
    for (let c=0; c<columns; c++) {
      const t=c/(columns-1)*(points.length-1);
      const j=Math.min(points.length-2,Math.floor(t));
      const f=t-j;
      const x=points[j][0]*(1-f)+points[j+1][0]*f;
      const y=points[j][1]*(1-f)+points[j+1][1]*f;
      const k=2*(r*columns+c);
      // A horizontal detail strip below the media keeps the axonometry proportional on phones.
      buffer[k]   = mobileAspect && !wide ? 800+(x-325)*2.65 : x;
      buffer[k+1] = mobileAspect && !wide ? 885+(y-865)*2.65*mobileAspect*900/1600 : y;
    }
  }
}
