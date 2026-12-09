'use strict';

// Both level selectors and the staff use this catalog.
const levels=[
 ...C_MAJOR_TONES.flatMap((tone,index)=>[true,false].map(hints=>({
  goal:'Hit the three '+tone+' notes',
  description: 'Find '+tone+' ('+(hints?'guided':'unguided')+')',
  pitches:(index>=4?[3,4,5]:[4,5,6]).map(octave=>tone+octave), hints, pages:1
 }))),
 {goal:'Write the C major scale',description:'C major scale (guided)',pitches:C_MAJOR_SCALE,hints:true,pages:1},
 {goal:'Write the C major scale',description:'C major scale (random pitches)',pitches:C_MAJOR_SCALE,hints:false,randomPrompt:true,pages:1},
 ...[2,3,4].map(pages=>({
  goal:'Write the C major scale',description:'C major scale ('+pages+' staffs)',
  pitches:C_MAJOR_SCALE,hints:true,pages
 }))
];

function currentLevel(){return levels[roundNumber-1]}
