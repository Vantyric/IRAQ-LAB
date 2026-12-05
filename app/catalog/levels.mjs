// Mathematical prerequisites increase from algebra to logs/trig to dynamics and inference.
const advanced=new Set([
  'rc','rl','rectifier','cantilever','confidence','shannon','path-loss','first-order',
  'overshoot','discrete-pole','pid','bayes-test','queue','eoq','photosynthesis','darcy',
  'dewpoint','wind-chill','gradient-step','sigmoid','sound-solid','amdahl','carnot'
]);
const foundation=new Set([
  'newton','freefall','pendulum','molarity','dilution','water-mass','ohm','series','parallel',
  'power','logic','mux','quadratic','complex-mod','pulley','fluid-pressure','axial-stress',
  'unsigned','memory-address','alu-add','backup-gap','alert-load','mfa-coverage','rotation-audit',
  'mendel','cell-area','kepler','lunar-phase','robot-straight','encoder','grid-carbon','rainwater',
  'water-use','material-recovery','thermal-capacity','wavelength','serialization','propagation',
  'bottleneck','payload','selection-sort','adjacency','hash-table-load','pwm','adc','rock-porosity',
  'geothermal','lapse-rate','rain-rate','pv-output','capacity-factor','heat-pump','binomial-mean',
  'zscore','reorder-point','utilization','takt'
]);
export const levelFor=id=>advanced.has(id)?'advanced':foundation.has(id)?'foundation':'intermediate';
export const levelLabels={foundation:['تمهيدي','Foundation'],intermediate:['متوسط','Intermediate'],advanced:['متقدم','Advanced'],custom:['مخصص','Custom']};
