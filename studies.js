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
  const wide = ['echo', 'syllabus', 'archive'].includes(kind);
  function stroke(r) {
    switch (kind) {
      case 'towers': {
        const i = Math.floor(r / 10);
        const lane = r % 10;
        const sides = 4 + i;
        const height = [124,182,150][i];
        function shell(t, angle) {
          const radius = 58 * (1 - .30 * Math.sin(t * Math.PI));
          const a = angle + t*(.55+control*1.6) + i*.35;
          return iso((i-1)*150 + radius*Math.cos(a),radius*.78*Math.sin(a),t*height);
        }
        const floors = 7;
        if (lane < floors) return curve(sides, u => shell(lane/(floors-1),u*tau));
        return curve(16, t => shell(t,(lane-floors)*tau/sides));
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
      case 'masonry': {
        const module = Math.floor(r/2);
        const a = module*Math.PI/15, b=a+Math.PI/15-.014;
        const shift=(.5+control)* (module===7 ? 27 : 6);
        const point = (angle, radius) => iso(Math.cos(angle)*radius,r%2*39,Math.sin(angle)*radius+shift);
        return [point(a,119),point(a,157),point(b,157),point(b,119),point(a,119)];
      }
      case 'echo': {
        const layer = r / (rows-1);
        return curve(36,u => [u*1780-90,836+76*(layer-.5)
          + 35*Math.sin(6*u+2*layer-time*.52)+17*Math.sin(12*u+control*2)]);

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
