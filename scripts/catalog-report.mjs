import {catalog} from '../app/catalog/index.mjs';
import {labs} from '../app/catalog/labs.mjs';
import {levelLabels} from '../app/catalog/levels.mjs';
console.log('# سجل التجارب العلمية\n\n'+labs.length+' مختبراً و'+catalog.length+' تجربة. القيم المرجعية عند الضبط الأصلي.\n');
for(const lab of labs){
  console.log('## '+lab.title.ar+' / '+lab.title.en+'\n');
  for(const model of catalog.filter(item=>item.group===lab.id)){
    console.log('### '+model.title.ar+' / '+model.title.en+'\n');
    console.log('- المستوى / Level — '+levelLabels[model.level].join(' / '));
    console.log('- المعادلة / Formula — `'+model.formula+'`');
    console.log('- الناتج المرجعي / Reference — `'+model.reference+(model.unit?' '+model.unit:'')+'`');
    console.log('- '+model.fields.map(field=>'`'+field.key+' = '+field.value+(field.unit?' '+field.unit:'')+' ['+field.min+', '+field.max+']`').join(' · '));
    console.log('- '+model.scope.ar+' '+model.scope.en);
    console.log('- [المصدر / Source]('+model.source+')\n');
  }
}
