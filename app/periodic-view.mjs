import {elements,iupac} from './periodic.mjs';
import {el,link,button,heading,panel,formField,table,empty,lang} from './ui.mjs';
export function periodic(){
  const filter=el('input',{type:'search',placeholder:lang('مثلاً Fe أو 26','For example: Fe or 26')});
  const grid=el('div',{class:'periodic-grid',dir:'ltr'});
  const details=el('div',{'aria-live':'polite'});
  function select(element){
    details.replaceChildren(panel(el('h2',{dir:'ltr'},element.symbol+' · '+element.name),
      table([lang('الخاصية','Property'),lang('القيمة','Value')],[
        [lang('العدد الذري','Atomic number'),element.z],[lang('الدورة','Period'),element.period],
        [lang('المجموعة أو السلسلة','Group or series'),element.group??
          (element.series==='lanthanide'?lang('اللانثانيدات','Lanthanides'):lang('الأكتينيدات','Actinides'))]
      ])));
  }
  function render(){
    const query=filter.value.trim().toLowerCase();
    grid.replaceChildren(...elements.map(element=>{
      const match=!query||[element.symbol,element.name,String(element.z)].some(value=>value.toLowerCase().includes(query));
      const group=element.group??(element.series==='lanthanide'?element.z-54:element.z-86);
      const row=element.series==='lanthanide'?8:element.series==='actinide'?9:element.period;
      return button([el('small',{},element.z),' ',el('strong',{},element.symbol)],()=>select(element),'element-cell col-'+group+' row-'+row,
        {title:element.name,disabled:!match});
    }));
    if(query&&!elements.some(e=>[e.symbol,e.name,String(e.z)].some(text=>text.toLowerCase().includes(query)))){
      details.replaceChildren(empty(lang('ماكو عنصر يطابق البحث.','No element matches this search.')));
    }
  }
  filter.addEventListener('input',render);render();select(elements[0]);
  return el('div',{class:'wrap page'},link('#tools',lang('الأدوات','Tools'),'back','arrow'),
    heading(lang('الجدول الدوري','Periodic table'),lang('ابحث بالرمز أو الاسم الإنجليزي أو العدد الذري. اختر عنصراً لعرض موقعه.','Search by symbol, English name or atomic number. Select an element to inspect its position.')),
    el('div',{class:'stack'},panel(formField(lang('ابحث عن عنصر','Search elements'),filter),
      el('div',{class:'periodic-scroll',tabindex:0,role:'region','aria-label':lang('شبكة الجدول الدوري','Periodic table grid')},grid)),
      details,el('a',{href:iupac,class:'back',target:'_blank',rel:'noopener noreferrer'},lang('المصدر • الجدول الدوري من IUPAC','IUPAC periodic table source'))));
}
