'use strict';

// The pair rule always puts the guided challenge first.
function guidedThenUnguided(level){
 return [true,false].map(hints=>({
  ...level,hints,description:level.description+' ('+(hints?'guided':'unguided')+')'
 }));
}

const C_MAJOR_TRIADS={
 I:['C4','E4','G4'],ii:['D4','F4','A4'],iii:['E4','G4','B4'],
 IV:['F4','A4','C5'],V:['G4','B4','D5'],vi:['A4','C5','E5'],'vii°':['B4','D5','F5']
};

function pitchForClef(pitch,clef){
 return clef==='bass'?pitch.replace(/\d+$/,octave=>Number(octave)-2):pitch;
}

const guidedScaleLesson={goal:'Write the C major scale',description:'C major scale (guided)',pitches:C_MAJOR_SCALE,hints:true,pages:1};
const freePlayLevel={...guidedScaleLesson,clef:'treble'};
const FREE_PLAY_SELECTION='free';
const MAZE_SELECTION='maze',WALK_SELECTION='barbie-walk';
let mazeMode=WALK_SELECTION;
function isArenaMode(value){return value===MAZE_SELECTION||value===WALK_SELECTION}
function arenaSaveKey(mode=mazeMode){
 if(mode!==WALK_SELECTION)return 'gr8skul.maze-run';
 // Keep the archived assault run available under its original key.
 if(gameShell.hasAttribute('data-bad-apple-intro'))return 'gr8skul.bad-apple-barbie-opening-run';
 return gameShell.hasAttribute('data-musician-street')?'gr8skul.musician-walk-run':'gr8skul.barbie-walk-run';
}
let mazeActive=false;
const MAZE_HERO_SCALE=.703125,MAZE_SPIDER_SCALE=.9,MAZE_ROBOT_SCALE=.759375,MAZE_GOBLIN_SCALE=.759375;

// Both level selectors and the staff use this catalog.
const trebleLessons=[
 guidedScaleLesson,
 {goal:'Write the C major scale',description:'C major scale (random pitches)',pitches:C_MAJOR_SCALE,hints:false,writeTheScore:{order:'random'},pages:1},
 ...guidedThenUnguided({
  goal:'Write the melody · Schubert’s Ninth',
  description:'Schubert’s Ninth (opening melody)',
  pitches:['C4','D4','E4','A3','B3','C4'],pages:1,
  // First two measures of the first movement’s opening horn theme (D. 944).
  writeTheScore:{order:'written',rhythm:{
   meter:[2,2],durations:[2,4,4,4,8,2],dotted:[3],barEnds:[2,5]
  }}
 }),
 ...guidedThenUnguided({
  goal:'Write the chord progression',description:'Chord progressions',
  chordProgression:{sequence:['I','IV','V','IV'],chords:C_MAJOR_TRIADS},pages:1
 }),
 ...C_MAJOR_TONES.flatMap((tone,index)=>guidedThenUnguided({
  goal:'Hit the three '+tone+' notes',description:'Find '+tone,findNote:true,
  pitches:(index>=4?[3,4,5]:[4,5,6]).map(octave=>tone+octave),pages:1
 }))
];

const levels=[];

function currentLevel(){return freePlay?freePlayLevel:levels[roundNumber-1]}
