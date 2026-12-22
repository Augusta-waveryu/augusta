// Each stamp is drawn in a 100-unit square. The matching cover frames the same
// object with a wider landscape so the child can recognise a story on the shelf.
const ink='#243e50',white='#fffced',red='#ff725f',gold='#ffc952',blue='#54b9e4',green='#58c49d',violet='#ab88ec',pink='#ffa0bf';
const path=(d,c='none')=>`<path d="${d}" fill="${c}"/>`;
const circle=(x,y,r,c=white)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const rect=(x,y,w,h,c,r=4)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const eyes=(x,y)=>circle(x-10,y,1.8,ink)+circle(x+10,y,1.8,ink)+path(`M${x-4} ${y+4}q4 6 8 0`);
const star=(x,y,r=1,c=gold)=>`<g transform="translate(${x} ${y}) scale(${r})">${path('M0-10 3-4 10-3 5 2 6 9 0 6-6 9-5 2-10-3-3-4Z',c)}</g>`;
const art=[
 // Aquarium, magician, duck race
 path('M29 56C-3 7 92 0 69 57q4 10 13 3c10-9 15 15-7 15q-9 0-12-5 4 21-12 11l-4-9q-11 21-17 4l3-8Q2 85 10 56q4-8 9 0t10 0',red)+eyes(47,42)+circle(70,56,10,gold)+circle(70,56,3)+path('M73 64l10 20 8-4-4-7-4 2'),
 path('M34 48Q4 12 23 12 35 9 42 42 46 2 61 10 75 15 52 45',white)+path('M19 46H81L72 84H28Z',ink)+rect(14,40,72,11,violet)+rect(25,56,50,12,red)+star(50,62)+star(79,23,.7),
 path('M50 49C34 14 81 9 77 38L92 43 75 50Q76 88 35 78 13 73 12 43 32 55 50 49Z',gold)+path('M76 37 92 43 75 50Z',red)+circle(65,34,2,ink)+path('M30 55Q55 47 50 62 38 73 30 55Z','#ffed91')+path('M11 83q9-5 18 0t18 0 18 0 18 0'),
 rect(23,25,54,60,'#48719a',12)+rect(27,16,46,11,gold)+path('M53 35C23 41 34 78 57 71L69 62Q43 62 53 35Z',gold)+star(65,43,.6)+star(14,54,.6),
 path('M11 72Q50 37 89 72V83H11Z',white)+path('M32 59Q24 35 50 10 76 35 68 59Z',red)+path('M32 58 22 74 38 67H62L78 74 68 58Z',blue)+circle(50,39,10,white)+path('M44 68Q38 77 50 91 62 77 56 68',gold)+star(81,27,.7),
 circle(31,31,11,pink)+circle(70,31,11,pink)+circle(50,42,23,'#deb592')+eyes(50,36)+path('M32 79Q6 66 13 52Q19 49 29 59L25 50 80 50 69 79Z',red)+rect(28,75,45,11,white)+star(52,62,.75),
 path('M12 63H88L74 82H27Z',blue)+path('M48 63V12L82 56H48M40 28 17 55H40Z',white)+path('M48 12H28L34 19 28 25H48',red)+path('M11 84Q19 79 27 84T43 84 59 84 75 84 91 84'),
 // Concert, paper city, radio, mystery ending
 rect(22,21,36,31,red,9)+path('M26 51V85M57 51V85M70 63V20L87 15V28L70 33')+rect(17,50,48,12,gold)+circle(64,64,7,blue)+path('M30 32H49M30 40H49'),
 rect(13,46,28,37,red)+rect(38,30,26,53,white)+rect(63,53,24,30,green)+path('M34 32 51 13 68 32ZM9 46 26 29 42 46Z',gold)+path('M24 56V63M74 64V70M46 42H55M46 51H55')+rect(45,64,12,19,blue),
 rect(32,12,36,52,gold,18)+path('M32 33H44M32 43H44M56 33H68M56 43H68M22 45Q22 73 50 73T78 45M50 74V85M33 86H67M15 27 9 22M80 29 88 20')+circle(50,54,3,red),
 path('M11 26Q30 17 50 29 70 17 89 26V78Q70 70 50 82 30 70 11 78Z',white)+path('M50 29V82M20 41H40M20 51H35M20 61H40')+path('M61 40Q62 31 73 35T71 49L69 55')+circle(69,64,2,red)+star(34,18),
 // Bike, camera, purple book
 circle(26,64,17,white)+circle(75,64,17,white)+path('M26 64 42 40H65L50 64Z',red)+path('M50 64 38 30M30 30H46M75 64 61 22H74M20 40H12M25 32H17'),
 rect(11,31,78,47,green,9)+rect(22,23,21,8,gold)+circle(54,54,21,white)+circle(54,54,14,'#366089')+circle(59,49,4)+rect(18,40,10,6,red)+star(76,22,.8),
 rect(20,14,51,69,violet)+path('M30 15V81M37 25H61M37 33H57')+circle(56,53,18,'#b2eef5')+path('M69 66 86 84 80 89 63 71Z',gold)+path('M46 51Q50 42 56 44'),
 // Railway, island door, boot, soup
 rect(21,14,58,60,red,11)+rect(28,24,44,25,'#bcf1fa')+path('M50 24V49M32 75 21 87M68 75 79 87M26 83H74')+circle(35,61,5,gold)+circle(65,61,5,gold),
 path('M15 82V46Q15 11 50 11T85 46V82Z',white)+path('M25 82V47Q25 22 50 22T75 47V82Z','#3686e3')+circle(62,62,5,gold)+path('M27 47H73M50 23V47M32 32 50 47 68 32M12 84H88'),
 path('M24 21H60L55 53Q91 49 86 79H20Z',gold)+rect(17,75,71,10,red)+rect(18,15,48,13,red)+path('M47 37H59M46 45H57M48 54H60')+star(35,61,.86),
 path('M13 45H87Q83 82 50 82T13 45Z',red)+path('M14 45Q23 27 70 38L82 15 89 21 75 46Z',gold)+path('M31 29Q39 22 32 14M48 28Q56 21 49 13M64 29Q72 22 65 14')+eyes(50,59),
 // Postcard, camping trailer, circus ticket
 rect(10,23,80,55,white)+rect(63,30,18,18,red)+circle(27,41,9,gold)+path('M11 67 31 48 40 57 55 46V77H11Z',green)+path('M56 30V71M63 57H79M63 65H75'),
 path('M13 68 47 18 85 68Z',gold)+path('M28 68 47 35 60 68Z',red)+rect(9,66,82,9,green)+circle(27,80,7)+circle(73,80,7)+path('M47 18 52 10M47 18 42 10'),
 path('M11 26H89V42Q73 50 89 58V74H11V58Q27 50 11 42Z',pink)+path('M62 28V35M62 42V48M62 56V62M62 68V74M70 40V60')+star(40,50,1.45),
 // Moth, shade tree, diary, shell
 path('M49 45Q6-6 13 41 15 53 30 57 12 78 32 82L50 65 68 82Q88 78 70 57 85 53 87 41 94-6 51 45Z',gold)+circle(28,41,7,violet)+circle(72,41,7,violet)+rect(45,35,10,36,'#865441')+path('M46 36 39 21M54 36 61 21'),
 path('M35 80V40H45V80Z',gold)+path('M40 55C0 70 1 30 19 29Q33-9 62 24C91 36 76 63 40 55Z',green)+path('M40 71V43L28 32M40 51 54 34M53 84V71H85V84')+rect(48,60,42,12,red),
 rect(22,12,56,76,gold,9)+path('M16 29H29M16 43H29M16 57H29M16 71H29')+circle(53,48,20,white)+eyes(53,44)+path('M41 77H65'),
 path('M37 75C0 58 5 32 22 33Q24 15 40 21 49 8 60 21 77 15 79 33C96 32 99 58 63 75L71 84H29Z',pink)+path('M22 33 42 71M40 21 47 71M60 21 53 71M79 33 58 71')+circle(50,71,10),
 // Snow, umbrella, four fingers, whale, letter
 path('M18 47 8 56H25Q22 89 63 73L88 56 66 58Q64 27 45 31 25 29 18 47Z',ink)+path('M30 48 12 55 26 58Z',gold)+circle(36,43,3)+path('M36 74 31 84M51 74 57 84M69 29H87M78 20V38M71 22 85 36M71 36 85 22'),
 path('M50 12V77Q49 92 36 84L34 77')+path('M9 53Q12 19 50 19T91 53Q80 43 71 53 61 43 50 53 39 43 29 53 20 43 9 53Z',red)+path('M29 53Q35 22 50 19 65 22 71 53',pink)+path('M20 21 15 29M79 18 75 25M81 65 77 73'),
 path('M31 74 13 52Q9 39 22 44L33 54 25 25Q26 14 36 20L44 43 41 16Q45 5 53 15L57 42 59 20Q64 11 70 21L69 47 76 32Q85 27 86 38L78 72Q58 100 31 74Z','#ffb881')+star(55,64,1.2,red),
 path('M14 53Q25 13 61 48L75 57Q71 38 89 39L85 57Q99 72 76 70 44 96 16 71Z',blue)+circle(30,54,3,ink)+path('M15 63Q34 76 47 61M42 33Q38 18 26 21M45 33Q48 13 56 17'),
 path('M12 43 50 14 88 43V82H12Z',gold)+rect(24,20,52,51,white)+path('M12 43 50 66 88 43V82H12Z',red)+path('M12 82 42 61M58 61 88 82')+star(50,39,1.3)
];
const skies=['b7ebe5','ffddcf','d3ecf8','c9d5fa','decff6','d5edba','ffe9bf','f8dcea','bbe1ff','ffebab','e8dafa','d9f6dd','c2ebcb','f5dfca','fbdabe','bdebec','efe1fe','ffe5bb','c5e7fa','ddedbf','ffdcde','d7d9fe','c5f1d8','fff0c6','b5ebf1','ddecff','ffdccd','d5e7fe','b5e4fa','eee0fd'];
export const sky=i=>'#'+skies[i%skies.length];
function emblem(i,lesson){
 if(art[i])return art[i];
 if(/^[a-z0-9_-]+\.(svg|png|webp)$/i.test(lesson?.image||'')){
  return `<image x="5" y="5" width="90" height="90" href="art/${lesson.image}"/>`;
 }
 return circle(50,52,36,white)+star(50,18,1.35)+
   `<text x="50" y="66" text-anchor="middle" font-weight="800" font-size="${i<99?36:25}" stroke="none" fill="${ink}">${i+1}</text>`;
}
const trim=(i,lesson)=>`<g stroke="${ink}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${emblem(i,lesson)}</g>`;
export function stamp(i,lesson){
 return `<svg viewBox="0 0 100 100" aria-hidden="true" style="background:${sky(i)}">${trim(i,lesson)}</svg>`;
}
export function scene(i,lesson){
 const x=55+(i*37)%54,y=23+i*7%34;
 const water=[0,2,6,15,18,19,24,28].includes(i);
 const space=[3,4,21,29].includes(i);
 const hills=[5,8,11,12,14,22,25,26].includes(i);
 let bg=space?circle(156,62,68,'#585c9c')+star(92,35,.65)+star(210,83,.7)
 :water?path('M0 87Q34 70 69 86T138 86 207 86 276 86V120H0Z','#4db6cf')+circle(74,58,6)+circle(82,39,3)+circle(209,64,5)
 :hills?path('M2 110Q61 31 122 84 181 26 230 79V120H0Z',i===25?white:'#8ccc92')+circle(x,y,14,gold)
 :path('M36 0H230V120H36Z',sky(i))+path('M50 0Q120 44 230 1')+Array.from({length:6},(_,k)=>path(`M${60+k*30} ${10+Math.sin(k*.55)*12}l12 3-8 14Z`,[gold,red,blue][k%3])).join('');
 return `<svg class="scene" aria-hidden="true" viewBox="0 0 230 120" preserveAspectRatio="xMaxYMid slice">
 <g stroke="none" opacity=".7">${bg}</g>
 <g stroke="none">${star(x,70,.64,white)}${star(200,34,.85,white)}${star(87,93,.5,gold)}<ellipse cx="148" cy="104" rx="45" ry="5" fill="#143a50" opacity=".14"/></g>
 <g transform="translate(97 9) rotate(${i%2?7:-6} 50 50)">${trim(i,lesson)}</g></svg>`;
}
