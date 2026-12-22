export const themes=['生活探险','校园兴趣','旅行与购物','自然与成长'];
export const weekOf=i=>Math.min(3,Math.floor(i/7));
export const rounds=[
 [
 ['r4-8','We watched the sharks swim at the _____.'],
 ['p-119','The first design failed, but we did not _____.'],
 ['r3-37','Our team _____ chose the players for the match.'],
 ['p-283','My grandmother made these dolls _____, without a machine.'],
 ['r2-191','We followed a map during the island _____.']
 ],[
 ['r1-97','Which musical _____ would you like to play?'],
 ['p-180','Let us _____ a funny ending for the story.'],
 ['r2-57','We watched a _____ about wild animals.'],
 ['r2-82','The weather _____ says it might snow.'],
 ['p-211','We need to _____ before the sun rises.']
 ],[
 ['r1-56','Our final _____ was a small fishing village.'],
 ['p-237','Can I _____ these boots before I buy them?'],
 ['r4-42','We shared a chocolate cake for _____.'],
 ['p-307','I want to _____ the school chess club.'],
 ['r2-16','Who is the _____ of this book?']
 ],[
 ['r2-122','A _____ with grey wings flew towards the light.'],
 ['p-339','We took the train _____ driving to the city.'],
 ['r1-152','How could we _____ the amount of rubbish we produce?'],
 ['p-157','I use postcards to _____ friends abroad.'],
 ['r3-51','A friendly smile gave me the _____ to sing on stage.']
 ]
];
export function dailyResult(a){
 return {type:'day',n:a.idx+1,right:a.ids.filter(id=>!a.missed?.[id]).length,
   wrote:!!a.composed,review:a.queue.length>a.ids.length};
}
