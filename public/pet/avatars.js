// Stable IDs. Keep 0–5 in their original order for existing rooms.
const ink='#382d42',cream='#fff8df',snow='#fffdf7',pink='#ff8794',gold='#ffbe36';
const path=(d,c='none',w=2.6)=>'<path d="'+d+'" fill="'+c+'" stroke-width="'+w+'"/>';
const oval=(x,y,r,h,c,w=0)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+h+'" fill="'+c+'" stroke-width="'+w+'"/>';
const pair=art=>art+'<g transform="translate(100 0) scale(-1 1)">'+art+'</g>';
const eye=(x,y)=>oval(x,y,4.4,5.7,ink)+oval(x-1.3,y-2,1.6,1.6,snow);
const eyes=pair(eye(33,55));
const blush=pair(oval(24,64,6,3.4,pink));
const smile=path('M44 65Q50 73 56 65');
const nose=path('M45 59Q50 57 55 59Q54 64 50 64Q46 64 45 59Z',ink,1)+path('M50 64Q46 71 41 66M50 64Q54 71 59 66');
const muzzle=oval(50,65,17,12,cream)+nose;
const face=eyes+blush+muzzle;
const bill=path('M39 62Q50 50 61 62Q50 74 39 62Z',gold,2)+path('M42 62H58','none',1.5);
const glint=path('M24 43Q27 36 34 34','none',4).replace('<path','<path stroke="#fff" opacity=".68"');
const ear=(c,inner=pink)=>pair(oval(24,29,14,14,c,3)+oval(24,29,7,7,inner));
const point=(c,inner=pink)=>pair(path('M16 45Q8 5 20 12L44 31Z',c,3)+path('M20 35L19 21L33 32Z',inner,0));
const head=c=>path('M13 57C13 33 31 23 50 23S87 33 87 57Q92 86 50 86T13 57Z',c,3);
const egg=c=>path('M15 57C18 35 31 15 50 15S82 35 85 57Q90 88 50 88T15 57Z',c,3);
const leaf=path('M50 24Q30 28 31 9Q50 7 50 24Q53 5 72 10Q69 27 50 24Z','#74d977');
const bow=path('M66 25Q52 6 52 22Q51 37 66 28Q83 43 81 24Q80 10 66 25Z','#ff5470')+oval(66,26,5,5,gold,2);
const bib=c=>path('M26 80L34 94L48 89Q77 92 78 78L58 74Z',c,3);
const floppy=c=>pair(path('M30 30Q21 18 10 40Q-1 65 14 66Q25 65 30 30Z',c,3));
const dog=(c,e)=>head(c)+floppy(e);
const tongue=path('M44 66V72A6 6 0 0 0 56 72V66',pink,2);
const spots=pair(oval(30,53,14,16,ink));
const star=path('M50 8L54 16L63 18L56 25L58 34L50 30L42 34L44 25L37 18L46 16Z',gold,2);
const goggles=pair(oval(33,32,15,11,'#755448',3)+oval(33,32,11,8,'#66e2ec',2)+path('M27 33L33 27',snow,3).replace('<path','<path stroke="white"'))+path('M48 32H52','none',5);
const stripes=path('M37 29L42 42L44 27L50 41L55 26L58 42L64 29Z',ink,0)+pair(path('M15 53L24 58L15 61M16 66L26 69L20 74',ink,0));
const wings=pair(path('M11 65Q3 46 24 39Q50 22 43 59Q31 81 11 65Z',cream,0));
const hat=path('M21 32L29 15Q53 6 72 18L78 32Z',gold)+path('M15 35Q47 22 85 35Q85 42 72 41Q48 35 27 41Q15 42 15 35Z','#ff9341')+oval(50,21,5,5,cream,2);
const tuft=path('M37 25Q29 9 47 18Q51 1 58 20L67 16Q72 27 56 29','#ff635b');
const tabby=pair(path('M26 65L8 62M26 70L12 75','none',2));
const palette=[
 ['泡泡鲸','#439ddd',head('#5fc4ff')+oval(50,72,29,12,cream)+pair(path('M16 63Q1 54 6 69Q12 78 22 76','#429cea'))+eyes+blush+smile+path('M50 24Q27 17 35 9Q44 3 50 24Q61 1 68 11Q73 19 50 24Z','#89ebff')+glint],
 ['松果松鼠','#d16a37',ear('#cc6338','#ffc465')+head('#f59448')+wings+face+path('M37 30Q42 22 35 16Q53 14 56 24L66 20Q66 29 57 31','#ce6338')],
 ['桃桃兔','#eb6898',pair(oval(34,24,10,21,snow,3)+oval(34,22,5,14,pink))+head(snow)+eyes+blush+nose+bow],
 ['冰球企鹅','#587ed9',bib('#fa5951')+egg('#48568a')+path('M50 43C23 11 1 84 50 84S77 11 50 43Z',snow,0)+eyes+bill+blush+star],
 ['青柠龟','#28a979',oval(50,54,42,34,'#29a36e',3)+egg('#a7e869')+oval(50,72,24,13,'#fff4ae')+eyes+blush+smile+leaf],
 ['枫糖小熊猫','#e35a46',point('#dd5732',cream)+head('#f67543')+pair(path('M15 60Q23 68 37 67L31 80Q17 74 15 60M24 45Q32 31 39 43Z',cream,0))+eyes+muzzle+glint],
 ['飞行小狗','#219ec4',bib('#ff6856')+dog('#fca758','#965644')+oval(50,51,9,21,cream)+eyes+blush+tongue+nose+goggles],
 ['雨帽小狗','#ee8727',bib('#4cc1a6')+dog(cream,'#894d36')+oval(33,54,13,14,'#de995e')+eyes+blush+nose+hat],
 ['云朵卷毛犬','#ab73e3',dog('#ead6ff','#b891e9')+face+path('M24 38C10 27 24 14 35 19Q50 1 61 19C84 9 91 44 66 37Q52 47 42 35Q31 45 24 38Z','#d2b4f6')+bow],
 ['星星牧羊犬','#536fc8',bib(gold)+point('#524b60',pink)+head('#524b60')+path('M50 25Q41 54 16 56Q13 85 50 84Q87 85 84 56Q59 54 50 25',snow,0)+pair(oval(33,53,10,11,cream))+eyes+blush+tongue+nose+star],
 ['南瓜橘猫','#fb9130',point('#ffa748')+head('#ffb446')+stripes+face+tabby],
 ['奶油黑猫','#6261bf',point('#4f4663')+head('#4f4663')+pair(oval(33,54,11,12,'#bdf8dc'))+eyes+blush+muzzle+tabby+bow],
 ['蜂蜜熊','#b47337',ear('#c3844c',cream)+head('#e8a75e')+face+path('M23 35Q27 15 51 18Q81 17 77 35Q72 38 65 32Q60 48 55 33Q50 27 43 34Q35 42 33 33Z',gold)+glint],
 ['竹叶熊猫','#399e6c',ear(ink,ink)+head(snow)+spots+pair(oval(32,54,7,8,snow))+eyes+blush+nose+leaf],
 ['柠檬鸭','#f6a526',egg('#ffdc49')+eyes+bill+blush+tuft+glint],
 ['草莓小鸡','#ef526d',egg('#ff889a')+oval(50,59,28,24,cream)+eyes+bill+blush+leaf+pair(oval(35,31,2,3,cream)+oval(44,27,2,3,cream))],
 ['荷叶蛙','#74b636',head('#87dc63')+pair(oval(30,33,16,17,'#87dc63',3)+oval(30,33,12,12,snow)+eye(30,33))+oval(50,72,23,12,cream)+pair(oval(25,55,7,4,pink))+path('M35 56Q50 70 65 56Q50 84 35 56Z',pink)],
 ['珊瑚六角龙','#dd589b',pair(path('M24 58Q-6 66 10 50Q-2 31 15 36Q5 12 29 31Z','#ff5797'))+head('#ffb8d0')+eyes+blush+smile+glint],
 ['太阳狮','#f2772d',path('M35 16Q50 -1 65 16Q88 8 86 34Q106 48 89 64Q92 90 66 87Q50 103 34 87Q9 90 11 64Q-6 48 14 34Q12 8 35 16Z','#fb7426',3)+ear(gold,pink)+'<g transform="translate(7 8) scale(.86)">'+head(gold)+face+'</g>'],
 ['薄荷考拉','#4a97b7',pair(oval(21,39,18,19,'#85bed7',3)+oval(21,39,12,13,snow))+head('#96cee6')+eyes+blush+oval(50,59,8,10,ink)+smile+leaf],
 ['红围巾狐','#df6037',bib('#e5484b')+point('#ea6436',ink)+head('#ff9248')+path('M15 55Q29 53 50 71Q71 53 85 55Q89 85 50 84Q11 85 15 55Z',cream,0)+eyes+blush+nose],
 ['彩虹独角兽','#b47acc',point(snow)+head(snow)+path('M22 39Q23 16 50 20Q79 17 77 35Q61 29 48 43L47 34Z','#9bd7ff')+path('M43 30L50 4L59 29Q51 35 43 30Z',gold)+path('M46 20L55 16M44 27L57 23')+eyes+blush+oval(50,70,17,11,'#ffbbde')+pair(oval(44,68,2,2,ink))+smile],
 ['月光猫头鹰','#9065cf',point('#996acf',cream)+head('#ad88eb')+pair(oval(33,52,17,18,cream,2)+eye(33,52))+path('M43 61L50 71L57 61Z',gold)+blush+star],
 ['芝麻虎','#eb8438',ear('#ff992b',ink)+head('#ffb32a')+stripes+eyes+blush+muzzle+tabby]
];
export const avatarNames=palette.map(([name])=>name);
export const trackColor=i=>palette[i][1];
export function avatar(i){
 const [name,color,art]=palette[i];
 return '<svg class="petFace" role="img" aria-label="'+name+'" viewBox="0 0 100 100" data-avatar="'+i+'">'+
  oval(50,50,49,49,color+'30')+'<g stroke="'+ink+'" stroke-linecap="round" stroke-linejoin="round">'+art+'</g></svg>';
}
