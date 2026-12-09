'use strict';

// The pair rule always puts the guided challenge first.
function guidedThenUnguided(level){
 return [true,false].map(hints=>({
  ...level,hints,description:level.description+' ('+(hints?'guided':'unguided')+')'
 }));
}

// Both level selectors and the staff use this catalog.
const levels=[
 ...C_MAJOR_TONES.flatMap((tone,index)=>guidedThenUnguided({
  goal:'Hit the three '+tone+' notes',description:'Find '+tone,
  pitches:(index>=4?[3,4,5]:[4,5,6]).map(octave=>tone+octave),pages:1
 })),
 {goal:'Write the C major scale',description:'C major scale (guided)',pitches:C_MAJOR_SCALE,hints:true,pages:1},
 {goal:'Write the C major scale',description:'C major scale (random pitches)',pitches:C_MAJOR_SCALE,hints:false,writeTheScore:{order:'random'},pages:1},
 {goal:'Write the C major scale',description:'C major scale (4 staffs)',pitches:C_MAJOR_SCALE,hints:true,pages:4},
 ...guidedThenUnguided({
  goal:'Write the melody · Schubert’s Ninth',
  description:'Schubert’s Ninth (opening melody)',
  pitches:['C4','D4','E4','A3','B3','C4'],pages:1,
  // First two measures of the first movement’s opening horn theme (D. 944).
  writeTheScore:{order:'written',reference:{
   meter:[2,2],durations:[2,4,4,4,8,2],dotted:[3],barEnds:[2,5]
  }}
 })
];

function currentLevel(){return levels[roundNumber-1]}
