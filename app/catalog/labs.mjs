import {lab} from './schema.mjs';

const p = 'https://openstax.org/details/books/university-physics-volume-';
const c = 'https://openstax.org/details/books/';
const ed = 'https://www.allaboutcircuits.com/textbook/';
export const physics = lab('physics','الفيزياء','Physics','orbit','mint',['الحركة والقوى والأمواج','Motion, forces and waves'],p+'1');
export const chemistry = lab('chemistry','الكيمياء','Chemistry','flask','lavender',['المادة والمحاليل والتفاعلات','Matter, solutions and reactions'],c+'chemistry-2e');
export const electrical = lab('electrical','الهندسة الكهربائية','Electrical engineering','bolt','gold',['الدوائر والطاقة الكهربائية','Circuits and electrical energy'],p+'2');
export const electronics = lab('electronics','الإلكترونيات','Electronics','chip','coral',['الإشارات والمنطق الرقمي','Signals and digital logic'],ed+'digital/');
export const math = lab('math','الرياضيات','Mathematics','function','mint',['الدوال والهندسة والجبر','Functions, geometry and algebra'],c+'calculus-volume-1');
export const mechanical = lab('mechanical','الهندسة الميكانيكية','Mechanical engineering','gear','gold',['الآلات والحرارة والموائع','Machines, heat and fluids'],p+'1');
export const civil = lab('civil','الهندسة المدنية','Civil engineering','bridge','lavender',['العوارض والأحمال والاتزان','Beams, loads and equilibrium'],'https://engineeringstatics.org/');
export const computer = lab('computer','هندسة الحاسوب','Computer engineering','chip','mint',['التمثيل الرقمي والذاكرة','Digital representation and memory'],'https://www.allaboutcircuits.com/textbook/digital/');
export const cyber = lab('cyber','الأمن السيبراني','Cybersecurity','shield','coral',['نماذج دفاعية ببيانات اصطناعية','Defensive models with synthetic data'],'https://csrc.nist.gov/projects/risk-management/about-rmf');
export const ai = lab('ai','الذكاء الاصطناعي','Artificial intelligence','orbit','lavender',['التعلم الآلي والتقييم','Machine learning and evaluation'],'https://developers.google.com/machine-learning/crash-course');
export const biology = lab('biology','علوم الأحياء','Biology','cell','mint',['الخلية والوراثة والبيئة الحيوية','Cells, inheritance and ecology'],c+'biology-2e');
export const astronomy = lab('astronomy','الفلك وعلوم الفضاء','Astronomy and space','planet','lavender',['المدارات والنجوم والرصد','Orbits, stars and observation'],c+'astronomy-2e');
export const robotics = lab('robotics','الروبوتات','Robotics','gear','coral',['الحركة والأذرع والمستشعرات','Motion, arms and sensors'],'https://modernrobotics.northwestern.edu/');
export const environment = lab('environment','البيئة والاستدامة','Environment and sustainability','leaf','mint',['الماء والنفايات والانبعاثات','Water, waste and emissions'],'https://www.epa.gov/ghgemissions/overview-greenhouse-gases');
export const materials = lab('materials','علوم المواد','Materials science','layers','gold',['المتانة والمرونة والنقل','Strength, elasticity and transport'],p+'1');
export const communications = lab('communications','الاتصالات','Communications','wave','lavender',['الإشارات وعرض الحزمة','Signals and bandwidth'],'https://ocw.mit.edu/courses/6-450-principles-of-digital-communications-i-fall-2006/');
export const networks = lab('networks','الشبكات','Networking','nodes','mint',['زمن الشبكة وسعتها','Latency and throughput'],'https://book.systemsapproach.org/');
export const software = lab('software','هندسة البرمجيات والخوارزميات','Software and algorithms','code','coral',['التعقيد والاعتمادية','Complexity and reliability'],'https://opendsa-server.cs.vt.edu/');
export const control = lab('control','أنظمة التحكم','Control systems','wave','gold',['الاستجابة والاستقرار','Response and stability'],'https://fbswiki.org/wiki/index.php/Feedback_Systems:_An_Introduction_for_Scientists_and_Engineers');
export const mechatronics = lab('mechatronics','الميكاترونكس','Mechatronics','gear','lavender',['الحركة والقياس وتوليد الإشارة','Motion, measurement and actuation'],'https://www.ni.com/en/shop/data-acquisition/measurement-fundamentals.html');
export const geology = lab('geology','الجيولوجيا وعلوم الأرض','Geology and Earth science','layers','gold',['الصخور والزلازل والمياه الجوفية','Rocks, earthquakes and groundwater'],'https://opengeology.org/textbook/');
export const weather = lab('weather','الأرصاد الجوية','Meteorology','cloud','mint',['الهواء والرطوبة والطقس','Air, humidity and weather'],'https://www.weather.gov/jetstream/');
export const renewable = lab('renewable','الطاقة المتجددة','Renewable energy','sun','gold',['الشمس والرياح والمياه','Sun, wind and water'],'https://www.energy.gov/eere/renewable-energy');
export const statistics = lab('statistics','الإحصاء وعلوم البيانات','Statistics and data science','chart','lavender',['التوزيعات والتقدير','Distributions and estimation'],c+'introductory-statistics-2e');
export const industrial = lab('industrial','الهندسة الصناعية وبحوث العمليات','Industrial engineering and operations research','nodes','coral',['المخزون والطوابير والإنتاج','Inventory, queues and production'],'https://ocw.mit.edu/courses/15-053-optimization-methods-in-management-science-spring-2013/');

export const labs = [physics,chemistry,electrical,electronics,math,mechanical,civil,computer,cyber,ai,biology,astronomy,robotics,environment,materials,communications,networks,software,control,mechatronics,geology,weather,renewable,statistics,industrial];

export const optics=lab('optics','البصريات','Optics','sun','gold',['العدسات والانكسار والحيود','Lenses, refraction and diffraction'],'https://openstax.org/details/books/university-physics-volume-3');
export const acoustics=lab('acoustics','الصوت والاهتزاز','Acoustics and vibration','wave','mint',['الأمواج الصوتية والرنين','Sound waves and resonance'],p+'1');
export const thermal=lab('thermal','الديناميكا الحرارية','Thermodynamics','sun','coral',['تحوّلات الغاز وانتقال الطاقة','Gas processes and energy transfer'],p+'2');
export const fluids=lab('fluids','ميكانيكا الموائع','Fluid mechanics','wave','lavender',['الجريان والضغط وقوى الطفو','Flow, pressure and buoyancy'],p+'1');
export const numerical=lab('numerical','الطرق العددية','Numerical methods','function','mint',['تقريب الحلول وتحليل الخطأ','Solution approximation and error'],'https://fncbook.com/');
labs.push(optics,acoustics,thermal,fluids,numerical);
