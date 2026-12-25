// Display feedback separately. A child's submitted sentence is immutable.
export function feedback(text){
 const line=text.trim();
 if(/\blook for from\b/i.test(line))return 'look for 后面先写要找的东西，再写地点。可以说 At the aquarium, I would look for the key under the desk.';
 const notes=[];
 if(/^[a-z]/.test(line))notes.push('句首字母要大写');
 if(!/[.?!]["’”]?$/.test(line))notes.push('句末补上句号、问号或感叹号');
 if(/\sAt\s/.test(line))notes.push('句中表示地点的 at 通常小写');
 return notes.length?notes.join('，')+'。':'再读一遍，检查时态和主语是否一致。';
}
// Minimal edit alignment keeps the rest of the word in place after a missing letter.
export function spelling(a,b){
 const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i+j));
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
 const rows=[];
 let i=a.length,j=b.length;
 while(i||j){
  if(i&&j&&a[i-1]===b[j-1])rows.push([a[--i],b[--j]]);
  else if(i&&j&&d[i][j]===d[i-1][j-1]+1)rows.push([a[--i],b[--j]]);
  else if(i&&d[i][j]===d[i-1][j]+1)rows.push([a[--i],'·']);
  else rows.push(['·',b[--j]]);
 }
 return rows.reverse();
}
export function remaining(r){
 return r.order||Array.from({length:5-r.pos},(_,i)=>i+r.pos);
}
export function skip(r){
 const [first,...rest]=remaining(r);
 if(!rest.length)return;
 (r.misses??={})[first]=!!r.miss;
 r.order=[...rest,first];
 r.miss=!!r.misses[rest[0]];
}
export function solved(r){
 if(!r.miss&&!r.replay)r.right++;
 r.order=remaining(r).slice(1);r.pos++;
 r.miss=!!r.misses?.[r.order[0]];
}
