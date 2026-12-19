// node tests/recall_timing.js [first-pass fast %] [base retry fast %]
// Offline Monte Carlo model. Timing and probabilities are assumptions, not student metrics.
const nextReview = require("../recall.js");
const assert = require("node:assert/strict");
global.window = {};
require("../books/cet6");
const words = new Set(window.VOCAB_BOOKS.cet6.map(c=>c.w));
assert.equal(words.size,2308);
assert.equal(nextReview("fast",null,1,1000,1),null);
const missed = nextReview("miss",null,1,1000,1);
assert.equal(missed.due,4);
const once = nextReview("fast",missed,5,10000,1);
assert.equal(once.due,25);
assert.equal(nextReview("fast",once,26,50000,1),null);

function simulate(seed, firstFast, retryFast, speed, pace=1) {
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  let now=0, trials=0, waits=0;
  const queue=[];
  const costs={fast:2.4, slow:5.5, help:9, miss:12};
  function practice(old) {
    const attempts=old?.tries || 0;
    // A forgotten word is harder on the next try. Learning saturates at 96%.
    const prob=old ? Math.min(.96, retryFast+0.04*(attempts-1)
      + (old.once ? .06 : 0) - (old.level === "miss" ? .09 : 0)) : firstFast;
    const x=rand();
    const level=rand()<prob ? "fast" : x<.45 ? "slow" : x<.75 ? "help" : "miss";
    now += Math.round(costs[level]*speed*(0.65+0.7*rand())*1000);
    const next=nextReview(level,old,++trials,now,pace);
    if (next) {
      next.tries=attempts+1;
      // Insert by due trial, preserving tie order.
      let pos=queue.length;
      while(pos && queue[pos-1].due>next.due) pos--;
      queue.splice(pos,0,next);
    }
  }
  for (const word of words) practice(null);
  const first=now, pending=queue.length;
  while(queue.length) {
    let i=queue.findIndex(r=>r.due<=trials && r.after<=now);
    if(i<0) {
      i=0;
      for(let j=1;j<queue.length;j++) if(queue[j].after<queue[i].after) i=j;
      const wait=Math.max(0,Math.ceil((queue[i].after-now)/1000)*1000);
      waits+=wait;
      now+=wait;
    }
    practice(queue.splice(i,1)[0]);
    assert(trials<100000);
  }
  return {first:first/60000, pending, trials, wait:waits/1000, total:now/60000};
}
const f=Number(process.argv[2]||70), r=Number(process.argv[3]||75);
assert(f>=15 && f<=89 && r>=20 && r<=88);
for (const [a,b,s] of [[f-10,r-6,1.1],[f,r,1],[f+10,r+6,.9],[f,r,.8],[f,r,1.2]]) {
  const runs=Array.from({length:100},(_,i)=>simulate(20261219+i,a/100,b/100,s));
  const q=(k,p=.5)=>Math.round(runs.map(row=>row[k]).sort((x,y)=>x-y)[Math.floor(p*runs.length)]);
  console.log({firstFast:a,retryBase:b,speed:s,initialMin:q("first"),pending:q("pending"),
    trials:q("trials"),totalMin:q("total"),p10:q("total",.1),p90:q("total",.9),waitSec:q("wait")});
}
