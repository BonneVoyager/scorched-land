// Shared by the loading screen and main menu. Draw before the game scripts
// and large landscape images have finished loading.
const titleGlyphs={
  S:['01111','10000','10000','01110','00001','00001','11110'],
  C:['01111','10000','10000','10000','10000','10000','01111'],
  O:['01110','10001','10001','10001','10001','10001','01110'],
  R:['11110','10001','10001','11110','10100','10010','10001'],
  H:['10001','10001','10001','11111','10001','10001','10001'],
  E:['11111','10000','10000','11110','10000','10000','11111'],
  D:['11110','10001','10001','10001','10001','10001','11110'],
  L:['10000','10000','10000','10000','10000','10000','11111'],
  A:['01110','10001','10001','11111','10001','10001','10001'],
  N:['10001','11001','11001','10101','10011','10011','10001']
};
function createMasthead() {
  const logo=document.createElement('canvas').getContext('2d');
  logo.canvas.width=880;
  logo.canvas.height=360;
  logo.translate(0,-46);
  const word=(str,y,size,colors)=>{
    const start=Math.round((logo.canvas.width-(6*str.length-1)*size)/2);
    const blocks=[];
    for(const [k,ch] of [...str].entries()) titleGlyphs[ch].forEach((row,j)=>{
      for(let i=0;i<5;i++) if(row[i]==='1') blocks.push([start+(k*6+i)*size,y+j*size,j]);
    });
    function stamp(dx,dy,edge,color) {
      logo.fillStyle=color;
      for(const [x,y] of blocks) logo.fillRect(x+dx-edge,y+dy-edge,size+2*edge,size+2*edge);
    }
    stamp(0,19,10,'#140f21');stamp(0,0,10,'#140f21');
    stamp(0,13,5,'#772334');stamp(0,7,5,'#c34827');stamp(0,0,4,'#e76a29');
    for(const [x,y,j] of blocks) {
      logo.fillStyle=colors[j];
      logo.fillRect(x-3,y-3,size+6,size+6);
      if(!blocks.some(([a,b])=>a===x && b===y-size)) {
        logo.fillStyle='#fff7c0';
        logo.fillRect(x-3,y-3,size+6,5);
      }
    }
  };
  word('SCORCHED',62,18,['#fff7c2','#ffef9a','#ffe581','#ffda5a','#ffca32','#ffb627','#ff9d1c']);
  word('LAND',237,19,['#ffe77b','#ffd557','#ffbe3a','#ffa72e','#ff922a','#ff7b2b','#ff6223']);
  for(const s of [-1,1]) {
    logo.save();logo.translate(logo.canvas.width/2,305);logo.scale(s,1);
    for(let i=0;i<3;i++) {
      const w=143-i*33;
      logo.fillStyle='#29142a';logo.fillRect(261,i*21-25,w+9,20);
      logo.fillStyle=['#fff2ad','#ffc72f','#ff8830'][i];logo.fillRect(265,i*21-21,w,9);
    }
    logo.restore();
  }
  return logo.canvas;
}
const masthead=createMasthead();
