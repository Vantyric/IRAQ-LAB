import {el,link,icon,heading,lang} from '../ui.mjs';
export function immersiveHome(){
  return el('div',{class:'wrap page im-page im-lobby'},
    heading(lang('المختبرات ثلاثية الأبعاد','Immersive laboratories'),
      lang('اختَر طاولة العمل. أمسك الأدوات وركّبها، وبعدين سجّل القياس بنفسك.',
        'Choose a bench. Pick up the instruments, assemble your setup and capture your own measurements.')),
    link('#immersive/gallery',lang('معرض الأصول ثلاثية الأبعاد','3D Asset Gallery'),'button','arrow'),
    el('div',{class:'im-lobby-grid'},
      entrance('science','flask',lang('مختبر العلوم','Science lab'),lang('حضّر عينة، انقل السائل بالماصّة، واقرأ pH والميزان.',
        'Prepare a sample, transfer liquid with a pipette, and read the pH meter and balance.'),['pH','mL','g']),
      entrance('circuit','bolt',lang('مختبر الدوائر','Electronics lab'),lang('ركّب دائرة على الـbreadboard ووصّل الملتيميتر والراسم.',
        'Build on a breadboard and connect a multimeter or oscilloscope.'),['LED','DC','RC'])));
}
function entrance(id,symbol,title,detail,units){
  return el('a',{href:'#immersive/'+id,class:'im-entrance im-entrance-'+id},
    el('div',{class:'im-entry-art','aria-hidden':'true'},icon(symbol),el('div',{dir:'ltr'},units.map(unit=>el('bdi',{},unit)))),
    el('div',{class:'im-entry-copy'},el('h2',{},title),el('p',{},detail),
      el('span',{},lang('ادخل المختبر','Enter lab'),icon('arrow','arrow'))));
}
