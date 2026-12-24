/* Tab Hội thoại: "Bạn hỏi". The learner sees what to find out, the partner knows the facts and answers only what was asked; at the end
   a short quiz about the answers. No model is needed: rules decide what a question asks for, and when they cannot decide the partner
   says so, as a person would. The first block only computes (tests/talk/ask.test.js), the second is the page.
   Key: studio:talkask {items:{card:{n,at}}, runs:[{at,card,react,asked,n,quiz,ok,bad,again}]}. */
{
const node=typeof window==='undefined',P=node?require('./talk-pattern.js'):window.PatternLogic;
/* ---------- the bank ----------
   Answers never start with Yes or No, so they fit "Is parking free?" as well as "Do you have parking?".
   price, at, num: {} is replaced by one of the values, and the learner types it at the end. one: whole answers, [English, Vietnamese], chosen from a list. */
const price=(en,...l)=>({k:'price',l:l.map(v=>({v,en:en.replace('{}','$'+(v%1?v.toFixed(2):v.toLocaleString('en-US'))),vi:'$'+(v%1?v.toFixed(2):v.toLocaleString('en-US'))}))});
const clock=v=>{const [h,m]=v.split(':').map(Number);return{h,m}};
const at=(en,...l)=>({k:'time',l:l.map(v=>{const {h,m}=clock(v),mm=m?':'+String(m).padStart(2,'0'):'';return{v,en:en.replace('{}',`${h%12||12}${mm} ${h<12?'a.m.':'p.m.'}`).replace(/\.\.$/,'.'),vi:`${h%12||12}${mm||' giờ'} ${h<11?'sáng':h<14?'trưa':h<18?'chiều':'tối'}`}})});
const num=(unit,en,...l)=>({k:'num',unit,l:l.map(v=>({v,en:en.replace('{}',v),vi:v+(unit?' '+unit:'')}))});
const one=(...l)=>({k:'one',l:l.map(([en,vi])=>({v:vi,en,vi}))});
/* vi: what to find out | ask: the question at the end | mean: "Sorry, do you mean …?" | sense: kinds of question that fit |
   on: words that name it | not: words that say it is something else | q: model questions, the simplest first */
const f=(vi,ask,mean,sense,on,not,val,...q)=>({vi,ask,mean,sense:sense.split(' '),on,not,val,q});
const GROUPS=[['daily','Đời thường'],['travel','Du lịch'],['work','Công việc'],['rent','Thuê nhà'],['health','Sức khoẻ']];
/* about: words for the thing itself; they do not say which fact is meant. */
const CARDS=[
{id:'hotel',g:'travel',vi:'Hỏi phòng khách sạn',who:'nhân viên lễ tân',scene:'Bạn gọi đến một khách sạn để hỏi trước khi đặt phòng.',about:'hotel|room',facts:[
  f('giá một đêm','Một đêm giá bao nhiêu?','the price per night','much','night|room|stay|rate','deposit',price("It's {} a night.",80,95,110,120,135,150),'How much is it per night?','How much does a room cost?',"What's the price per night?"),
  f('có bữa sáng kèm không','Có bữa sáng kèm không?','whether breakfast is included','yn','breakfast|meal|food','',one(['Breakfast is included.','Có'],["Breakfast isn't included.",'Không']),'Is breakfast included?','Does the price include breakfast?','Does the room come with breakfast?'),
  f('mấy giờ nhận phòng','Mấy giờ nhận phòng?','the check-in time','time','checkin|checking in|arrive','',at('Check-in starts at {}.','13:00','14:00','15:00','16:00'),'What time is check-in?','When can I check in?','What time does check-in start?'),
  f('mấy giờ trả phòng','Trả phòng lúc mấy giờ?','the check-out time','time','checkout|checking out|leave|until','breakfast',at('Check-out is at {}.','9:30','10:00','10:30','11:00'),'What time is check-out?','When do I have to check out?','What time do I need to check out?'),
  f('có chỗ đậu xe không','Chỗ đậu xe thế nào?','parking','yn much where','park|parking|car','',one(['Parking is free.','Có, miễn phí'],['Parking is $15 a day.','Có, $15 một ngày'],["We don't have parking.",'Không có']),'Do you have parking?','Is there parking?','Is there a parking lot?'),
  f('cách sân bay bao lâu','Đi từ sân bay mất mấy phút?','the distance from the airport','far long','airport','',num('phút',"It's about {} minutes from the airport.",15,20,25,30,40),'How far is the hotel from the airport?','How far is it from the airport?','How long does it take to get there from the airport?')]},
{id:'train',g:'travel',vi:'Mua vé tàu',who:'nhân viên quầy vé',scene:'Bạn ở ga, muốn đi tàu đến Boston hôm nay.',about:'train|boston|ticket',facts:[
  f('giá vé','Giá vé bao nhiêu?','the ticket price','much','ticket|fare|fair|one way','',price('A ticket is {}.',28,35,42,49,56,64),'How much is a ticket?','How much does a ticket cost?',"What's the fare?"),
  f('chuyến tiếp theo mấy giờ chạy','Chuyến tiếp theo mấy giờ chạy?','the time of the next train','time','next|leave|leaves|depart|departs|departure|train','last|final|arrive|arrives|arrival|get there|get to',at('The next train leaves at {}.','9:15','10:40','13:20','15:45','17:10'),'What time does the next train leave?','When is the next train?','When does the next train leave?'),
  f('đi mất bao lâu','Đi mất mấy phút?','how long the trip takes','long','take|takes|trip|ride|journey|arrive|arrives|get there|get to|last','',num('phút','The trip takes {} minutes.',45,50,70,80,95),'How long does it take?','How long is the trip?','How long does the trip take?'),
  f('sân ga nào','Sân ga số mấy?','the platform','where','platform|track|gate|get on|board|leave from|leaves from|depart from','',num('',"It's platform {}.",2,3,4,6,7,9),'Which platform is it?','What platform does it leave from?','Where do I get on the train?'),
  f('có phải đổi tàu không','Phải đổi tàu mấy lần?','whether you need to change trains','yn where often many','change|transfer|direct|switch|nonstop|non stop','',one(["It's a direct train.",'Không phải đổi'],['You change trains once.','Một lần'],['You change trains twice.','Hai lần']),'Do I need to change trains?','Is it a direct train?','Do I have to transfer?'),
  f('chuyến cuối mấy giờ','Chuyến cuối mấy giờ?','the time of the last train','time','last|final','last long|it last',at('The last train is at {}.','21:30','22:15','22:50','23:20'),'What time is the last train?','When is the last train?','When does the last train leave?')]},
{id:'tour',g:'travel',vi:'Hỏi tour một ngày',who:'nhân viên công ty du lịch',scene:'Bạn muốn đi một tour trong ngày và hỏi trước khi mua.',about:'tour|trip',facts:[
  f('giá một người','Giá một người bao nhiêu?','the price per person','much','person|adult|ticket|tour|trip','lunch|food|meal',price("It's {} per person.",45,55,60,75,85,90),'How much is it per person?','How much does the tour cost?',"What's the price per person?"),
  f('mấy giờ bắt đầu','Tour bắt đầu lúc mấy giờ?','the start time','time','start|starts|begin|begins|leave|depart|meet|tour|trip','end|ends|finish|finishes|back|return|over|lunch|eat',at('The tour starts at {}.','7:30','8:00','8:30','9:00','9:30'),'What time does the tour start?','When does it start?','What time does it begin?'),
  f('gặp nhau ở đâu','Gặp nhau ở đâu?','the meeting place','where','meet|meeting|start|starts|begin|leave|pick up|go','',one(['We meet in front of the museum.','Trước viện bảo tàng'],['We meet at the train station.','Ở ga tàu'],['We meet at the main gate of the park.','Ở cổng chính công viên'],['We meet next to the post office.','Cạnh bưu điện']),'Where do we meet?','Where is the meeting point?','Where does the tour start?'),
  f('có bữa trưa kèm không','Có bữa trưa kèm không?','whether lunch is included','yn','lunch|food|meal|eat','',one(['Lunch is included.','Có'],["Lunch isn't included.",'Không']),'Is lunch included?','Does the price include lunch?','Does the tour come with lunch?'),
  f('đi mất mấy tiếng','Tour dài mấy tiếng?','how long the tour is','long','take|takes|last|tour|trip','',num('tiếng','It takes about {} hours.',4,5,6,7,8),'How long is the tour?','How long does it take?','How long does the tour last?'),
  f('nhóm có mấy người','Nhóm nhiều nhất mấy người?','the size of the group','many','people|group|person|guest','',num('người','The group has up to {} people.',8,10,12,15,20),'How many people are in the group?','How big is the group?','How many people are on the tour?')]},
{id:'shuttle',g:'travel',vi:'Xe buýt sân bay',who:'nhân viên quầy thông tin',scene:'Bạn vừa xuống máy bay, muốn đi xe buýt vào trung tâm.',about:'bus|shuttle|airport|downtown|ticket',facts:[
  f('giá vé','Giá vé bao nhiêu?','the ticket price','much','ticket|fare|fair|bus|shuttle|downtown|city|center','taxi|cab|uber',price('A ticket is {}.',6,8,10,12,15,18),'How much is a ticket?','How much is the bus?','How much does a ticket cost?'),
  f('bao lâu có một chuyến','Mấy phút có một chuyến?','how often the bus comes','often','bus|buses|shuttle|run|come|leave','',num('phút',"There's a bus every {} minutes.",10,15,20,30,40),'How often does the bus come?','How often do the buses run?','How often is there a bus?'),
  f('vào trung tâm mất bao lâu','Vào trung tâm mất mấy phút?','how long it takes to get downtown','long far','take|takes|downtown|get|ride|trip|city|center','',num('phút','It takes about {} minutes.',25,30,35,45,50),'How long does it take to get downtown?','How long is the ride?','How long does it take?'),
  f('đón xe ở đâu','Đón xe ở đâu?','the bus stop','where','stop|bus|shuttle|catch|get|take|station|board','ticket|buy|pay',one(['The stop is outside exit 2.','Ngoài cửa số 2'],['The stop is next to the taxis.','Cạnh chỗ đón taxi'],['The stop is across the street.','Bên kia đường'],['The stop is outside exit 5.','Ngoài cửa số 5']),'Where is the bus stop?','Where can I get the bus?','Where does the bus leave from?'),
  f('trả bằng thẻ được không','Trả tiền thế nào?','paying by card','yn how','card|cash|pay|credit','',one(['You can pay by card.','Trả thẻ được'],['You can only pay in cash.','Chỉ tiền mặt']),'Can I pay by card?','Do you take credit cards?','Can I use a credit card?'),
  f('chuyến cuối mấy giờ','Chuyến cuối mấy giờ?','the time of the last bus','time','last|final','',at('The last bus is at {}.','21:45','22:30','23:00','23:30'),'What time is the last bus?','When is the last bus?','When does the last bus leave?')]},
{id:'restaurant',g:'daily',vi:'Gọi hỏi nhà hàng',who:'nhân viên nhà hàng',scene:'Bạn định đi ăn tối với bạn bè và gọi hỏi nhà hàng.',about:'restaurant|table|dinner',facts:[
  f('mấy giờ đóng cửa','Nhà hàng đóng cửa mấy giờ?','the closing time','time','close|closes|closed|closing|late|shut|until|stop serving','special|breakfast|lunch',at('We close at {}.','21:00','21:30','22:00','22:30','23:00'),'What time do you close?','When do you close?','How late are you open?'),
  f('có bàn ngoài trời không','Có bàn ngoài trời không?','tables outside','yn','outside|outdoor|outdoors|patio|terrace','park|parking',one(['We have tables outside.','Có'],['All our tables are inside.','Không']),'Do you have tables outside?','Can we sit outside?','Is there a table outside?'),
  f('có món chay không','Món chay thế nào?','vegetarian food','yn what many','vegetarian|vegan|meat','',one(['We have three vegetarian dishes.','Có 3 món'],['We have five vegetarian dishes.','Có 5 món'],["We don't have any vegetarian dishes.",'Không có']),'Do you have vegetarian food?','Do you have any vegetarian dishes?','Is there anything vegetarian on the menu?'),
  f('có cần đặt bàn không','Có cần đặt bàn không?','whether you need a reservation','yn','reservation|reserve|book|booking|walk in','',one(['You only need a reservation on weekends.','Chỉ cần vào cuối tuần'],["You don't need a reservation.",'Không cần'],['You always need a reservation.','Lúc nào cũng cần']),'Do I need a reservation?','Do I need to book a table?','Do I have to make a reservation?'),
  f('món đặc biệt hôm nay','Món đặc biệt hôm nay là gì?',"today's special",'what yn','special|recommend|popular|best','',one(["Today's special is grilled salmon.",'Cá hồi nướng'],["Today's special is roast chicken.",'Gà quay'],["Today's special is mushroom pasta.",'Mì Ý nấm'],["Today's special is beef stew.",'Bò hầm']),"What's today's special?",'What is the special today?','Do you have any specials today?'),
  f('đậu xe ở đâu','Đậu xe ở đâu?','parking','yn where much','park|parking|car','',one(['You can park behind the restaurant.','Sau nhà hàng'],["There's a parking lot across the street.",'Bãi xe bên kia đường'],['You can only park on the street.','Chỉ đậu được trên đường']),'Where can I park?','Is there parking?','Do you have parking?')]},
{id:'bike',g:'daily',vi:'Mua xe đạp cũ',who:'người bán xe',scene:'Bạn thấy tin bán một chiếc xe đạp cũ và gọi cho người bán.',about:'bike|bicycle',facts:[
  f('giá bán','Giá bán bao nhiêu?','the price','much','bike|want|asking|ask','lock|helmet',price("I'm asking {}.",60,75,90,120,140,160),'How much is the bike?','How much do you want for it?','How much are you asking?'),
  f('mua được mấy năm rồi','Xe mua cách đây mấy năm?','how old it is','long time old','old|buy|bought|had|use|used|age|did you get','can i|could i|see|pick',num('năm','I bought it {} years ago.',2,3,4,5,6),'How old is it?','When did you buy it?','How long have you had it?'),
  f('có hỏng gì không','Xe có vấn đề gì?','whether it has any problems','yn what','problem|wrong|damage|damaged|broken|fix|fixed|work|working|condition|repair|scratch|scratches|issue|good shape','',one(['The brakes need some work.','Phanh cần sửa'],['It has a few scratches.','Có vài vết xước'],['The back tire is old.','Lốp sau cũ'],["There's nothing wrong with it.",'Không hỏng gì']),'Is there anything wrong with it?','Does it have any problems?','What condition is it in?'),
  f('có kèm khoá không','Có kèm khoá không?','whether it comes with a lock','yn','lock','',one(['It comes with a lock.','Có'],["It doesn't come with a lock.",'Không']),'Does it come with a lock?','Is a lock included?','Do I get a lock with it?'),
  f('xem xe ở đâu','Xem xe ở đâu?','where you can see it','where','see|pick|look|meet|live|address|bike|try','bought|buy',one(["It's at my house on Pine Street.",'Nhà ở phố Pine'],["It's at my office on Lake Street.",'Văn phòng ở phố Lake'],["It's at my shop on Oak Street.",'Cửa hàng ở phố Oak']),'Where can I see it?','Where can I pick it up?','Where is the bike?'),
  f('mấy giờ xem xe được','Người bán rảnh từ mấy giờ?','a time to see it','time','see|free|pick|meet|look|come|available|can i buy','did you',at("I'm free after {}.",'16:00','16:30','17:00','18:00','18:30'),'What time can I see it?','When are you free?','When can I pick it up?')]},
{id:'repair',g:'daily',vi:'Sửa màn hình điện thoại',who:'thợ sửa điện thoại',scene:'Điện thoại của bạn bị vỡ màn hình. Bạn vào tiệm sửa.',about:'phone|screen|repair|fix',facts:[
  f('giá sửa','Giá sửa bao nhiêu?','the price of the repair','much','screen|fix|repair|replace|phone','warranty',price("It's {} to fix the screen.",60,75,85,95,110,130),'How much is it to fix the screen?','How much does the repair cost?','How much will it cost?'),
  f('sửa mất bao lâu','Sửa mất mấy phút?','how long the repair takes','long time','take|takes|fix|repair|ready|done|finish|pick|get my phone|get it back','warranty',num('phút','It takes about {} minutes.',30,40,45,50,70),'How long does it take?','How long will the repair take?','When will it be ready?'),
  f('có bảo hành không','Bảo hành mấy tháng?','the warranty','yn long','warranty|guarantee','',num('tháng',"There's a {}-month warranty.",3,6,12),'Is there a warranty?','How long is the warranty?','Does the repair come with a warranty?'),
  f('có mất dữ liệu không','Dữ liệu trong máy thế nào?','whether your data is safe','yn what','data|photo|picture|file|lose|erase|delete|back up|backup','',one(['Your data will be safe.','Không mất gì'],['You should back up your data first.','Nên sao lưu trước']),'Will I lose my data?','Is my data safe?','Will my photos be safe?'),
  f('có cần hẹn trước không','Có cần hẹn trước không?','whether you need an appointment','yn','appointment|book|reservation|walk in','',one(['You need an appointment.','Có'],["You don't need an appointment.",'Không']),'Do I need an appointment?','Do I have to make an appointment?','Can I come without an appointment?'),
  f('mấy giờ đóng cửa','Tiệm đóng cửa mấy giờ?','the closing time','time','close|closes|closing|late|shut','',at('We close at {}.','17:30','18:00','18:30','19:00','20:00'),'What time do you close?','When do you close?','How late are you open?')]},
{id:'class',g:'daily',vi:'Hỏi lớp tiếng Anh',who:'nhân viên trung tâm',scene:'Bạn muốn học một lớp tiếng Anh buổi tối và đến trung tâm hỏi.',about:'class|classes|course|lesson|english',facts:[
  f('học phí một tháng','Học phí một tháng bao nhiêu?','the price of the class','much','course|class|classes|lesson|tuition|month','',price("It's {} a month.",90,120,150,180,200,240),'How much is the class?','How much does it cost per month?','How much is it a month?'),
  f('mấy buổi một tuần','Mấy buổi một tuần?','how many classes there are a week','often many','week|class|classes|lesson|meet','student|people|big|large|size',num('buổi','There are {} classes a week.',2,3,4,5),'How many classes are there a week?','How often are the classes?','How often does the class meet?'),
  f('lớp có mấy học viên','Lớp có mấy học viên?','the size of the class','many','student|people|big|small|large|size','',num('người','There are {} students in the class.',8,10,12,14,15),'How many students are in the class?','How big is the class?','How many people are in the class?'),
  f('mấy giờ vào học','Mấy giờ vào học?','the start time','time','start|starts|begin|begins|class|classes|lesson','end|ends|finish|finishes|over|test',at('Class starts at {}.','17:30','18:00','18:30','19:00','19:30'),'What time does the class start?','What time is the class?','When does the class start?'),
  f('có kiểm tra đầu vào không','Có kiểm tra đầu vào không?','whether there is a test','yn what','test|exam|placement','hard|difficult|easy',one(["There's a short test on the first day.",'Có, ngày đầu tiên'],["There's a short online test.",'Có, trên mạng'],["There's no test.",'Không']),'Is there a test?','Do I have to take a test?','Do I need to take a test?'),
  f('giáo viên là người nước nào','Giáo viên là người nước nào?','where the teacher is from','what where yn','teacher|teach|teaches|instructor','',one(['The teacher is from Canada.','Canada'],['The teacher is from Australia.','Úc'],['The teacher is from England.','Anh'],['The teacher is from Ireland.','Ireland']),'Where is the teacher from?','Where does the teacher come from?','What country is the teacher from?')]},
{id:'job',g:'work',vi:'Hỏi về một công việc',who:'người tuyển dụng',scene:'Bạn thấy một tin tuyển dụng và gọi hỏi thêm.',about:'job|position|company',facts:[
  f('lương một giờ','Lương một giờ bao nhiêu?','the pay','much what','pay|pays|salary|wage|make|earn|paid','experience|vacation|holiday',price('The pay is {} an hour.',18,20,22,24,25,28),'How much does the job pay?',"What's the pay?",'What is the salary?'),
  f('giờ làm việc','Làm từ mấy giờ đến mấy giờ?','the working hours','time what','hours|schedule|shift|what time (?:do|does|will|would|is) (?:i|it|we|work|the)','vacation|off|home',one(['The hours are 9 to 5.','9 giờ đến 5 giờ'],['The hours are 8 to 4.','8 giờ đến 4 giờ'],['The hours are 10 to 6.','10 giờ đến 6 giờ']),'What are the working hours?','What are the hours?','What time does work start?'),
  f('bao giờ bắt đầu làm','Bao giờ bắt đầu làm?','the start date','time','start|begin|join','what time|hours',one(['The job starts on March 1st.','Ngày 1 tháng 3'],['The job starts next Monday.','Thứ Hai tuần sau'],['The job starts in two weeks.','Hai tuần nữa'],['The job starts on June 1st.','Ngày 1 tháng 6']),'When does the job start?','When can I start?','What is the start date?'),
  f('có được làm ở nhà không','Được làm ở nhà mấy ngày?','working from home','yn long often','home|remote|remotely|online','',one(['You can work from home two days a week.','2 ngày một tuần'],['You can work from home on Fridays.','Thứ Sáu hàng tuần'],["You can't work from home.",'Không được']),'Can I work from home?','Is it possible to work from home?','How often can I work from home?'),
  f('cần mấy năm kinh nghiệm','Cần mấy năm kinh nghiệm?','the experience you need','yn long much what','experience|experienced|how many years (?:do|of|should)','',num('năm','You need at least {} years of experience.',2,3,4,5),'How much experience do I need?','Do I need any experience?','How many years of experience do I need?'),
  f('được nghỉ phép mấy ngày','Một năm nghỉ phép mấy ngày?','the vacation days','many long much yn','vacation|holiday|day off|days off|time off','',num('ngày','You get {} vacation days a year.',10,12,15,18,20),'How many vacation days do I get?','How much vacation time do I get?','How many days off do I get?')]},
{id:'meeting',g:'work',vi:'Hỏi về buổi họp',who:'đồng nghiệp',scene:'Ngày mai có buổi họp nhưng bạn chưa nhận được thông tin gì.',about:'meeting',facts:[
  f('mấy giờ họp','Họp lúc mấy giờ?','the start time','time','meeting|start|starts|begin|begins','end|ends|finish|finishes|over',at('It starts at {}.','9:30','10:00','11:00','13:30','14:00','15:30'),'What time is the meeting?','When does the meeting start?','What time does it start?'),
  f('họp ở phòng nào','Họp ở phòng số mấy?','the room','where','room|meeting|floor|held','',num('',"It's in room {}.",204,305,412,508,610),'Where is the meeting?','Which room is it in?','What room is the meeting in?'),
  f('họp bao lâu','Họp mấy phút?','how long the meeting is','long','take|takes|last|meeting|end|ends|finish','',num('phút',"It'll take about {} minutes.",20,30,40,45,50,90),'How long is the meeting?','How long will it take?','How long will the meeting last?'),
  f('ai điều hành','Ai điều hành buổi họp?','who is leading the meeting','who','lead|leads|leading|run|runs|running|host|in charge|organize|organizing','there|come|comes|coming|attend|attending|join|joining',one(['Anna is leading the meeting.','Anna'],['David is leading the meeting.','David'],['Maria is leading the meeting.','Maria'],['Kevin is leading the meeting.','Kevin']),'Who is leading the meeting?','Who is running the meeting?','Who is in charge of the meeting?'),
  f('cần mang gì','Cần mang gì?','what you need to bring','what yn','bring|prepare|my laptop|my computer|a laptop','',one(['Bring your laptop.','Máy tính xách tay'],['Bring the sales report.','Báo cáo bán hàng'],["You don't need to bring anything.",'Không cần gì']),'What should I bring?','Do I need to bring anything?','What do I need to bring?'),
  f('họp về chuyện gì','Họp về chuyện gì?','the topic','what','about|topic|agenda|subject|discuss','',one(["It's about the new website.",'Trang web mới'],["It's about next year's budget.",'Ngân sách năm sau'],["It's about the office move.",'Chuyển văn phòng'],["It's about a customer complaint.",'Khiếu nại của khách']),'What is the meeting about?','What are we going to talk about?',"What's the topic?")]},
{id:'report',g:'work',vi:'Nhận việc từ sếp',who:'sếp của bạn',scene:'Sếp vừa giao bạn viết một báo cáo. Hỏi cho rõ trước khi làm.',about:'report',facts:[
  f('bao giờ phải xong','Bao giờ phải xong?','the deadline','time what long','due|deadline|need|want|finish|ready|have|send|submit','share|paper|copy|you send',one(['I need it by Friday.','Thứ Sáu'],['I need it by Wednesday.','Thứ Tư'],['I need it by Monday morning.','Sáng thứ Hai'],['I need it by the end of the month.','Cuối tháng']),'When do you need it?','When is it due?',"What's the deadline?"),
  f('dài mấy trang','Dài khoảng mấy trang?','the length','long many','page|long','do i have|take|need it',num('trang','It should be about {} pages.',3,5,8,10,12),'How long should it be?','How many pages should it be?','How long should the report be?'),
  f('viết cho ai đọc','Báo cáo viết cho ai?','who the report is for','who','read|reads|for|audience|report','help|ask|contact|question|questions',one(["It's for the sales team.",'Nhóm bán hàng'],["It's for a new client.",'Khách hàng mới'],["It's for the managers.",'Các quản lý']),'Who is it for?','Who is the report for?','Who is going to read it?'),
  f('cần giúp thì hỏi ai','Cần giúp thì hỏi ai?','who can help you','who yn','help|ask|contact|question|questions|talk|work with','',one(['You can ask Daniel.','Daniel'],['You can ask Linda.','Linda'],['You can ask Peter.','Peter'],['You can ask Emma.','Emma']),'Who can help me?','Who can I ask for help?','Who should I ask if I have questions?'),
  f('nộp bằng cách nào','Nộp bằng cách nào?','how to send it','how where yn','send|submit|email|share|print|give|put|paper copy|on paper','week|tomorrow|today|monday|tuesday|wednesday|thursday|friday|late|later',one(['Email it to me.','Gửi email'],['Put it in the shared folder.','Để vào thư mục chung'],['Give me a printed copy.','Đưa bản in']),'How should I send it?','How do you want me to send it?','Where should I send it?')]},
{id:'apartment',g:'rent',vi:'Hỏi thuê căn hộ',who:'chủ nhà',scene:'Bạn thấy tin cho thuê căn hộ và gọi cho chủ nhà.',about:'apartment|place|flat',facts:[
  f('tiền thuê một tháng','Tiền thuê một tháng bao nhiêu?','the rent','much','rent|rant|month|monthly|apartment|place','when|due|how (?:do|can|should) i pay|deposit|utility|utilities|water|electricity',price('The rent is {} a month.',850,950,1100,1200,1350,1500),'How much is the rent?',"What's the monthly rent?",'How much is it per month?'),
  f('tiền đặt cọc','Tiền cọc bao nhiêu?','the deposit','much yn what','deposit|in advance|upfront','refundable|refund|back|how (?:do|can|should) i pay',price('The deposit is {}.',400,500,600,700,800,900),'How much is the deposit?','Is there a deposit?','Do I have to pay a deposit?'),
  f('tiền điện nước tính thế nào','Tiền điện nước tính thế nào?','utilities','yn much what','utility|utilities|water|electricity|electric|bill|gas|internet','',one(['Utilities are included.','Đã gồm trong tiền thuê'],["Utilities aren't included.",'Trả riêng'],["Water is included, but electricity isn't.",'Gồm nước, điện trả riêng']),'Are utilities included?','Does the rent include utilities?','Do I have to pay for utilities?'),
  f('có được nuôi thú cưng không','Thú cưng thì sao?','pets','yn what','pet|cat|dog|animal','',one(['Pets are allowed.','Được nuôi'],["Pets aren't allowed.",'Không được'],['Only small pets are allowed.','Chỉ con nhỏ']),'Are pets allowed?','Can I have a pet?','Do you allow pets?'),
  f('bao giờ dọn vào được','Bao giờ dọn vào được?','the move-in date','time yn','move|available|free|ready','',one(["It's available now.",'Ngay bây giờ'],["It's available next week.",'Tuần sau'],["It's available on May 1st.",'Ngày 1 tháng 5'],["It's available on July 15th.",'Ngày 15 tháng 7']),'When can I move in?','When is it available?','When is the apartment available?'),
  f('có mấy phòng ngủ','Mấy phòng ngủ?','the number of bedrooms','many','bedroom|room|big','bathroom',num('phòng','It has {} bedrooms.',2,3,4),'How many bedrooms does it have?','How many bedrooms are there?','How many rooms does it have?')]},
{id:'roommate',g:'rent',vi:'Thuê phòng ở ghép',who:'người đang ở trong nhà',scene:'Bạn muốn thuê một phòng trong nhà ở chung và gọi hỏi.',about:'room|house|place',facts:[
  f('giá phòng một tháng','Phòng một tháng bao nhiêu?','the rent','much','rent|rant|month|monthly|room','when|due|how (?:do|can|should) i pay',price('The room is {} a month.',350,400,450,500,550,650),'How much is the room?','How much is the rent?','How much is it per month?'),
  f('nhà có mấy người','Trong nhà có mấy người?','how many people live there','many who','people|person|roommate|live|lives|living','bathroom|shower|bath',num('người','There are {} people in the house.',2,3,4,5),'How many people live there?','How many people are in the house?','How many people live in the house?'),
  f('có phòng tắm riêng không','Phòng tắm riêng hay chung?','the bathroom','yn many who','bathroom|shower|toilet|bath','',one(['The room has its own bathroom.','Riêng'],['You share the bathroom with one person.','Chung với một người'],['You share the bathroom with two people.','Chung với hai người']),'Do I have my own bathroom?','Is there a private bathroom?','Do I have to share the bathroom?'),
  f('phòng có đồ đạc gì','Phòng có đồ đạc gì?','the furniture','yn what','furnished|furniture|bed|desk','',one(['It has a bed and a desk.','Giường và bàn'],['It only has a bed.','Chỉ có giường'],['The room is empty.','Phòng trống']),'Is the room furnished?','Does the room have any furniture?','What furniture is in the room?'),
  f('giặt đồ ở đâu','Giặt đồ ở đâu?','the laundry','yn where','laundry|wash|washer|washing|clothes','',one(["There's a washing machine in the basement.",'Tầng hầm'],["There's a washing machine in the kitchen.",'Trong bếp'],["There's a laundromat across the street.",'Tiệm giặt bên kia đường']),'Where can I do laundry?','Is there a washing machine?','Where can I wash my clothes?'),
  f('ra ga tàu điện bao xa','Đi bộ ra ga mất mấy phút?','the distance to the subway','far long where yn','station|subway|train|metro','',num('phút',"It's a {}-minute walk to the subway.",5,7,10,12,15),'How far is the subway station?','How far is it to the subway?','How long does it take to walk to the subway?')]},
{id:'dentist',g:'health',vi:'Hẹn khám răng',who:'lễ tân phòng khám',scene:'Bạn muốn đi lấy cao răng và gọi đến phòng khám.',about:'appointment|dentist|clinic|office',facts:[
  f('gần nhất là bao giờ có lịch','Lịch trống gần nhất là bao giờ?','the next opening','time yn','appointment|opening|available|come|see|next|earliest|soon|slot|anything|today|tomorrow|monday|tuesday|wednesday|thursday|friday','pay|bring|insurance|take|long',one(['The next opening is Tuesday morning.','Sáng thứ Ba'],['The next opening is Wednesday afternoon.','Chiều thứ Tư'],['The next opening is Thursday morning.','Sáng thứ Năm'],['The next opening is Friday afternoon.','Chiều thứ Sáu']),'When can I come in?','When is the next appointment?','When can I see the dentist?'),
  f('giá lấy cao răng','Lấy cao răng giá bao nhiêu?','the price of a cleaning','much','cleaning|clean|checkup|visit|appointment','',price('A cleaning is {}.',70,80,95,110,125),'How much is a cleaning?','How much does a cleaning cost?',"What's the price of a cleaning?"),
  f('có nhận bảo hiểm không','Có nhận bảo hiểm không?','insurance','yn what','insurance','',one(['We take most insurance plans.','Nhận hầu hết các loại'],["We don't take insurance.",'Không nhận']),'Do you take insurance?','Do you accept insurance?','Can I use my insurance?'),
  f('làm mất bao lâu','Làm mất mấy phút?','how long it takes','long','take|takes|cleaning|last|appointment|visit','',num('phút','It takes about {} minutes.',30,40,45,50),'How long does it take?','How long is the appointment?','How long does a cleaning take?'),
  f('cần mang gì theo','Cần mang gì theo?','what you need to bring','what yn','bring|document|documents|prepare','',one(['Bring your ID.','Giấy tờ tuỳ thân'],['Bring a list of your medicines.','Danh sách thuốc đang uống'],["You don't need to bring anything.",'Không cần gì']),'What should I bring?','Do I need to bring anything?','What do I need to bring?'),
  f('phòng khám ở đâu','Phòng khám ở đâu?','the address','where','clinic|office|address|located|find|you','',one(["We're next to the bank.",'Cạnh ngân hàng'],["We're across from the library.",'Đối diện thư viện'],["We're behind the post office.",'Sau bưu điện'],["We're above the pharmacy.",'Trên lầu hiệu thuốc']),'Where are you located?','Where is the clinic?',"What's your address?")]},
{id:'pharmacy',g:'health',vi:'Mua thuốc',who:'dược sĩ',scene:'Dược sĩ vừa đưa bạn một hộp thuốc. Hỏi cách uống cho rõ.',about:'medicine|medication|drug',facts:[
  f('ngày uống mấy lần','Ngày uống mấy lần?','how often you take it','often','take|day|daily|times|medicine','',one(['Take it once a day.','1 lần'],['Take it twice a day.','2 lần'],['Take it three times a day.','3 lần'],['Take it four times a day.','4 lần']),'How often should I take it?','How many times a day should I take it?','How often do I take this medicine?'),
  f('mỗi lần mấy viên','Mỗi lần mấy viên?','how many pills to take','many much','pill|tablet|capsule|dose|take|each time','',one(['Take one pill each time.','1 viên'],['Take two pills each time.','2 viên'],['Take three pills each time.','3 viên']),'How many pills should I take?','How many pills do I take each time?','How many should I take each time?'),
  f('uống trước hay sau khi ăn','Uống trước hay sau khi ăn?','taking it before or after meals','yn time how','food|meal|eat|eating|stomach|before|after|(?:when|what time) (?:do|should|can|must) i take','',one(['Take it after meals.','Sau khi ăn'],['Take it before meals.','Trước khi ăn'],['Take it with or without food.','Lúc nào cũng được']),'Should I take it before or after meals?','Do I take it with food?','Can I take it on an empty stomach?'),
  f('có gây buồn ngủ không','Thuốc có gây buồn ngủ không?','whether it makes you sleepy','yn what','sleepy|drowsy|side effect|tired|drive|sleep','',one(['It can make you sleepy.','Có thể'],["It won't make you sleepy.",'Không']),'Will it make me sleepy?','Does it make you sleepy?','Can it make me sleepy?'),
  f('uống trong mấy ngày','Uống trong mấy ngày?','how long to take it','long time','take|day|week|stop|finish|taking','how long (?:after|before)|(?:when|what time) (?:do|should|can|must) i take',num('ngày','Take it for {} days.',5,7,10,14),'How long should I take it?','How many days should I take it?','How long do I need to take it?'),
  f('giá tiền','Giá bao nhiêu?','the price','much','medicine|box','take|pill',price("It's {}.",8.5,12,14.5,18,22.75),'How much is it?','How much does it cost?',"What's the price?")]},
{id:'gym',g:'health',vi:'Đăng ký phòng gym',who:'nhân viên phòng gym',scene:'Bạn muốn tập ở một phòng gym gần nhà và vào hỏi.',about:'gym',facts:[
  f('giá một tháng','Một tháng giá bao nhiêu?','the monthly price','much','month|monthly|membership|join|member','class|classes|yoga|trial',price("It's {} a month.",25,30,35,40,45,55),'How much is it per month?','How much is a membership?','How much does a membership cost?'),
  f('mấy giờ mở cửa','Mấy giờ mở cửa?','the opening time','time','open|opens|opening|early','close|closes|closing|late|until',at('We open at {}.','5:00','5:30','6:00','6:30','7:00'),'What time do you open?','When do you open?','What time does the gym open?'),
  f('có được tập thử không','Được tập thử thế nào?','a free trial','yn much long','trial|try|free','',one(['You can try the gym free for one day.','1 ngày'],['You can try the gym free for three days.','3 ngày'],["We don't have a free trial.",'Không được tập thử']),'Is there a free trial?','Can I try it first?','Do you have a free trial?'),
  f('hợp đồng mấy tháng','Hợp đồng thế nào?','the contract','yn long','contract|cancel|sign|commitment|quit|stop anytime|stop any time|have to stay','',one(["There's no contract.",'Không có hợp đồng'],['The contract is for six months.','6 tháng'],['The contract is for one year.','1 năm']),'Is there a contract?','Do I have to sign a contract?','How long is the contract?'),
  f('có lớp yoga không','Lớp yoga thế nào?','yoga classes','yn time often','class|classes|yoga','',one(['There are yoga classes every morning.','Mỗi buổi sáng'],['There are yoga classes on weekends.','Cuối tuần'],["We don't have yoga classes.",'Không có']),'Do you have yoga classes?','Are there any yoga classes?','Do you offer yoga classes?'),
  f('có chỗ tắm không','Có chỗ tắm không?','showers','yn where','shower','',one(['We have showers.','Có'],["We don't have showers.",'Không']),'Are there showers?','Do you have showers?','Is there a place to shower?')]}];
for(const c of CARDS)c.facts.forEach((x,i)=>{x.id=c.id+':'+i;const w=s=>new RegExp(`\\b(?:${s})(?:s|es)?\\b`);x.onRe=w(x.on);x.notRe=x.not?w(x.not):null});

/* A round of one card: facts with one value each, the same for the same seed. */
function seeded(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function deal(card,seed){const r=seeded(seed);return card.facts.map(x=>({...x,val:{...x.val,l:undefined,all:x.val.l},got:x.val.l[Math.floor(r()*x.val.l.length)]}))}

/* ---------- which fact does a question ask for? ---------- */
/* Words that say nothing about the topic. */
const PLAIN=new Set(('how much many long often far big large what which when where who whose time day date price prices cost costs costing rate fee charge total amount money number is are am was were be been do does did done doing can could will would should shall may might must have has had get gets got need needs want like it its this that these those there here they them he she we us i me my mine you your yours our the a an of for to in on at by with from and or so but if whether any some one ones please about each per every all exactly usually normally approximately around long go going up '+
  'number hour hours minute minutes days weeks months years um uh hi hello hey ok okay well thanks thank sorry excuse sir madam maam just also then now today tomorrow tonight know tell ask say wonder wondering question hours kind').split(' '));
const VOCAB=new Map(CARDS.map(c=>[c.id,[...new Set(c.facts.flatMap(x=>x.on.match(/[a-z]{5,}/g)||[]))]]));
/* One change apart: a letter more, less, other, or two swapped. */
function close1(a,b){if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;const x=a.slice(i),y=b.slice(i);return x.slice(1)===y||x===y.slice(1)||x.slice(1)===y.slice(1)||x.length>1&&x[0]===y[1]&&x[1]===y[0]&&x.slice(2)===y.slice(2)}
const TOPIC=new Set(CARDS.flatMap(c=>c.facts.flatMap(x=>(x.on+'|'+x.not).match(/[a-z]+/g)||[])));
function norm(t,card){
  let s=' '+String(t).slice(0,300).toLowerCase().replace(/[’‘`´]/g,"'").replace(/\b([ap])\.\s?m\b\.?/g,'$1m')
    .replace(/\bcan't\b/g,'can not').replace(/\bwon't\b/g,'will not').replace(/n't\b/g,' not').replace(/'m\b/g,' am').replace(/'re\b/g,' are').replace(/'ve\b/g,' have').replace(/'ll\b/g,' will').replace(/\bi'd like\b/g,'i would like').replace(/'d\b/g,' would').replace(/\b(what|when|where|who|how|it|that|there|here)'s\b/g,'$1 is').replace(/\b(whats|wheres|whens|hows)\b/g,m=>m.slice(0,-1)+' is').replace(/'s\b/g,'').replace(/'/g,'')
    .replace(/[?!;]+|\.(?=\s|$)/g,' ; ').replace(/,/g,' , ').replace(/[^a-z0-9;, ]+/g,' ')+' ';
  s=s.replace(/\s+/g,' ').replace(/ how (match|mush|must|march|mud|mutt|mach|munch) /g,' how much ').replace(/ how (manny|money) (?!is|does|do )/g,' how many ').replace(/ what (tie|tine|timer) (is|do|does|can) /g,' what time $2 ').replace(/ break ?fast /g,' breakfast ')
    .replace(/ check(ed|s)? ?in(g)? /g,' checkin ').replace(/ check(ed|s)? ?out(g)? /g,' checkout ').replace(/ the posit | the possit /g,' the deposit ').replace(/ par king /g,' parking ').replace(/ bed ?rooms /g,' bedrooms ').replace(/ bath ?rooms? /g,' bathroom ').replace(/ (check|chick) (in|out) /g,' check$2 ').replace(/ cheque /g,' check ');
  s=s.replace(/ (prize|pride|priced)(?= )/g,' price').replace(/ (the|a|ticket) fair(?= )/g,' $1 fare').replace(/ (\w+(?: \w+){0,3}) \1(?= )/g,' $1');   // "when can… when can I"
  if(card)s=s.split(' ').map(w=>w.length<5||PLAIN.has(w)||TOPIC.has(w)||TOPIC.has(w.replace(/e?s$/,''))?w:VOCAB.get(card.id).find(v=>v[0]===w[0]&&close1(v,w))||w).join(' ');
  return s.trim()}
/* "Could you tell me", "I'd like to know": what follows has the order of a statement. */
const LEAD=/^(?:(?:um|uh|hi|hello|hey|ok|okay|so|well|and|also|but|then|yes|no|please|sorry|thanks|thank you|excuse me|good (?:morning|afternoon|evening)|sir|madam|,|;) )+/;
const INDIRECT=/^(?:.*? )??(?:(?:can|could|would|will) you (?:please )?(?:tell|explain to|let) (?:me|us)(?: know)?|(?:please )?tell me|do you know|(?:would|want|need|like|love)(?: like| love)? to (?:know|ask)(?: you)?|(?<!who )can i (?:ask|know)|may i (?:ask|know)|i (?:am |was )?(?:just )?wondering|i wonder)(?: about)?(?: |$)/;
const WH='how much|how many|how long|how often|how far|how big|how old|how late|how do|how can|how should|what|when|where|who|which',AUX='is|are|do|does|did|can|could|will|would|should';
const MUCH=/\bhow much\b|\b(?:price|cost|rate|fee|fare|charge|salary|wage|rent|rant)s?\b|\b(?:expensive|cheap)\b|\bhow many dollars\b/;
/* The kinds of question in one piece of text. */
function senses(s){
  const o=new Set(),units='hours|minutes|days|weeks|months|years',t=s.replace(/\bin charge\b/g,'incharge');
  if(MUCH.test(t)&&!/\binclude|\bcomes? with\b/.test(t))o.add('much');
  if(new RegExp(`\\bhow long\\b|\\bhow much time\\b|\\bhow many (${units}|vacation days)\\b|\\bduration\\b`).test(t))o.add('long');
  if(/\b(?:what|which) (?:time|day|date)\b|\bwhen\b|\bhow (?:late|early|soon)\b|(?<!how much |any |each |one |vacation |more )\btime\b(?! off)|\bstart date\b|\bdeadline\b/.test(t)||/\bhours\b/.test(t)&&!/\bhow (many|long)\b/.test(t))o.add('time');
  if(/\bhow (?:far|close|near)\b|\bdistance\b/.test(t))o.add('far');
  if(/\bwhere\b|\baddress\b|\blocation\b|\b(?:what|which) (?:is the |\w+ )?(?:floor|room|street|platform|track|gate|building)\b/.test(t))o.add('where');
  if(/\bhow (?:big|large)\b|\bnumber of\b/.test(t)||/\bhow many\b/.test(t)&&!new RegExp(`\\bhow many (${units}|times|dollars)\\b`).test(t))o.add('many');
  if(/\bhow (?:often|many times|regularly|frequently|many (?:days|classes|lessons) (?:a|per|each|every) week)\b|\bbetween (?:the )?buses\b/.test(t))o.add('often');
  if(/\bwho(?:se|m)?\b/.test(t))o.add('who');if(/\bhow old\b/.test(t))o.add('old');
  if(/\bhow (?:do|does|can|could|should|shall|will|would|to)\b/.test(t))o.add('how');
  if(/\b(?:what|which)\b/.test(t)&&!/\b(?:what|which) (?:time|day|date)\b/.test(t))o.add('what');
  if(new RegExp(`^(?:${AUX}|have|has|am|if|whether|any)\\b`).test(t)||!o.size&&new RegExp(`\\b(?:${AUX}) (?:i|you|it|we|they|there|the|my|pets|breakfast|lunch|parking|utilities)\\b|\\b(?:if|whether)\\b`).test(t))o.add('yn');
  return o}
const strip=s=>{let t=s.replace(LEAD,''),ind=false;const m=INDIRECT.exec(t+' ');if(m){t=(t+' ').slice(m[0].length).trim();ind=true}return{t:t.replace(LEAD,'').replace(/^(?:(?:what|how) about|about) /,''),ind}};
/* One turn -> its questions, each {t, ind}: at punctuation, at "and" before a question word, and where a second question begins. */
function clauses(s){
  const parts=s.split(' ; ').flatMap(x=>x.split(new RegExp(`(?: ,)? (?:and|also|or)(?: also)?(?= (?:${WH}|${AUX})\\b)|(?<!^ ?(?:when|if) .*) ,(?= (?:${WH}|${AUX})\\b)`))).map(x=>x.replace(/[;,]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean),out=[];
  for(const p of parts){let rest=p;for(let guard=0;guard<4;guard++){
      const {t}=strip(rest),off=rest.length-t.length,re=new RegExp(` (?=(?:(?:how much|how many|how long|how often|how far|what time|when|where|who|what is|which)\\b|(?:is|are|do|does|can) (?:it|i|you|we|they|there|the|my|pets|breakfast|lunch|parking|utilities)\\b))`,'g');let cut=-1;
      for(let m;m=re.exec(t);){const pre=t.slice(0,m.index),wh=/^ ?(how|wh)/.test(t.slice(m.index));if(pre.split(' ').length>=3&&senses(pre).size&&(wh||new RegExp(`\\b(?:${AUX})\\b`).test(pre))&&!/\b(?:if|whether|like|do|does|before|after)$/.test(pre)&&!(/\b(?:i|you|we|they|to)$/.test(pre)&&/^ ?do it\b/.test(t.slice(m.index)))){cut=off+m.index;break}re.lastIndex=m.index+1}
      if(cut<0)break;out.push(rest.slice(0,cut));rest=rest.slice(cut).trim()}
    out.push(rest)}
  const l=out.map(strip).filter(x=>x.t).flatMap(x=>{const m=/^(how much|what time|when|where|how long|how many) (.*) and ((?:the |a |an )?\w+(?: \w+)?)$/.exec(x.t);return m&&!senses(m[3].replace(MUCH,'')).size?[{t:m[1]+' '+m[2],ind:x.ind},{t:m[1]+' is '+m[3],ind:x.ind}]:[x]});   // "how much is the rent and the deposit"
return l.filter((x,i)=>!(i<l.length-1&&(l[i+1].t+' ').startsWith(x.t+' ')))}   // "how much… how much is it"
/* {sure: facts asked for, maybe: facts it could be, known: it was a real question about something else} */
function look(card,t){
  const S=senses(t),about=new RegExp(`\\b(?:${card.about})s?\\b`,'g'),words=t.split(' '),hit=[],off=[];
  for(const x of card.facts){if(x.notRe&&x.notRe.test(t))continue;const on=x.onRe.test(t),fit=x.sense.some(k=>S.has(k));if(on&&fit)hit.push(x);else if(on)off.push(x)}
  const left=t.replace(about,' ').split(/\s+/).filter(w=>w&&!PLAIN.has(w)&&!/^(expensive|cheap|salary|wage|rent|fare|pay|pays)$/.test(w)&&!/^\d/.test(w));
  /* the fact that is named by its own word, not only by the thing itself ("how much is the deposit for the apartment") */
  const own=hit.filter(x=>x.onRe.test(t.replace(about,' ')));let sure=own.length?own:hit;
  if(!sure.length&&S.size&&!left.length){const g=card.facts.filter(x=>!(x.notRe&&x.notRe.test(t))&&x.sense[0]!=='yn'&&x.sense[0]!=='what'&&S.has(x.sense[0]));if(g.length===1||g.length&&g[0]===card.facts[0]&&S.has('much'))sure=[g[0]];else if(g.length&&g.length<3)return{sure:[],maybe:g,known:true}}
  if(!sure.length&&!S.size&&off.length){const o=off.filter(x=>x.onRe.test(t.replace(about,' '))),l=o.length?o:off;if(l.length===1&&words.length<=5&&!/^(?:i|my|we|he|she)\b/.test(t))return{sure:l,maybe:[],known:true};return{sure:[],maybe:l.slice(0,2),known:true}}
  if(sure.length>1){const both=/ (?:and|or) /.test(t)&&sure.length===2;if(!both){const n=x=>(t.match(new RegExp(x.onRe.source,'g'))||[]).length,most=Math.max(...sure.map(n)),top=sure.filter(x=>n(x)===most);if(top.length>1)return{sure:[],maybe:top.slice(0,2),known:true};sure=top}}
  if(sure.length)return{sure,maybe:[],known:true};
  let maybe=off.filter(x=>x.onRe.test(t.replace(about,' ')));
  if(!maybe.length){const g=card.facts.filter(x=>!(x.notRe&&x.notRe.test(t))&&x.sense[0]!=='yn'&&x.sense[0]!=='what'&&S.has(x.sense[0]));if(g.length===1)maybe=g}
  return{sure:[],maybe:maybe.slice(0,2),known:S.size>0&&(left.length>0||words.length>2)}}
const AGAIN=/\b(?:(?:say|repeat) (?:that|it)|(?:that|it|say|come) again|repeat|pardon|(?:did|do|could|can) not (?:hear|catch|understand)|one more time|speak (?:more )?slow(?:ly|er)|what did you say)\b|^sorry$|^what$|^excuse me$/;
const PERSONAL=/\b(?:your name|how old are you|how are you|are you married|where (?:are|do) you (?:from|come from)|the weather)\b/;
/* What the partner does. facts: this round's (deal). ctx: {ask: facts offered in "do you mean", last: the last answer}.
   -> {kind: 'answer', facts, parts: words per fact, say} | clarify {facts, say} | again | end | no | hello | off | lost, each with say. */
function reply(card,facts,said,ctx={}){
  const s=norm(said,card),get=l=>l.map(x=>facts.find(y=>y.id===x.id)),line=l=>l.map(x=>x.got.en).join(' '),bare=s.replace(/[;,]/g,' ').replace(/\s+/g,' ').trim();
  const small=(kind,say)=>({kind,facts:[],parts:[],say});
  if(!bare)return small('lost',"Sorry, I didn't catch that.");
  if(/^(?:(?:ok|okay|no|thanks|thank you|great|well) )*(?:that is (?:all|it|everything)|(?:good ?)?bye(?: bye)?|(?:i have )?no more questions)\b/.test(bare))return small('end','All right. Goodbye!');
  const ask=ctx.ask||[];
  if(ask.length===1&&/^(?:yes|yeah|yep|yup|right|correct|exactly|sure|i do|that is right)\b/.test(bare)&&bare.split(' ').length<=4)return{kind:'answer',facts:get(ask),parts:[''],say:line(get(ask)),yes:true};
  if(ask.length&&/^(?:no|nope|not really)(?: (?:no|thanks|thank you|sorry|i do not))*$/.test(bare))return small('no','OK. Go ahead.');
  if(PERSONAL.test(bare)&&!(card.id==='class'&&/teacher/.test(bare)))return small('off',"Sorry, I can't help you with that.");
  const L=clauses(s),R=L.map(x=>({...x,...look(card,x.t)})),sure=[],parts=[];
  const real=R.some(x=>x.sure.length&&senses(x.t).size);
  for(const x of R)for(const y of x.sure)if(!sure.includes(y)&&(!real||senses(x.t).size)){sure.push(y);parts.push((x.ind?'… ':'')+x.t)}
  if(sure.length){const l=get(sure.slice(0,2));return{kind:'answer',facts:l,parts:parts.slice(0,2),say:line(l)}}
  if(AGAIN.test(bare)||AGAIN.test(bare.replace(LEAD,'')))return ctx.last?small('again',ctx.last):small('lost',"Sorry, I didn't catch that.");
  const maybe=[...new Set(R.flatMap(x=>x.maybe))].slice(0,2);
  if(maybe.length)return{kind:'clarify',facts:get(maybe),parts:[],say:`Sorry, do you mean ${maybe.map(x=>x.mean).join(', or ')}?`};
  if(/^(?:hi|hello|hey|good (?:morning|afternoon|evening))\b/.test(bare)&&bare.split(' ').length<=4)return small('hello','Hello.');
  if(/^(?:ok |okay |great |oh )*(?:thanks|thank you)\b/.test(bare)&&bare.split(' ').length<=5)return small('hello',"You're welcome.");
  return R.some(x=>x.known)?small('off',"Sorry, I'm not sure about that."):small('lost',"Sorry, I didn't catch that.")}

/* ---------- the form of a question ----------
   Only mistakes that are certain. part: the words of one question from reply(), "… " in front: it followed "could you tell me". */
const V='cost|start|begin|open|close|take|leave|include|have|need|come|go|last|run|work|offer|accept|allow|get|make|pay|meet|arrive|finish|end|stop|want',VS='costs|starts|begins|opens|closes|takes|leaves|includes|has|needs|comes|goes|lasts|runs|works|offers|accepts|allows|gets|makes|pays|meets|arrives|finishes|ends|stops|wants',VD='started|opened|closed|included|had|took|left|came|went';
const ONE='room|price|rent|trip|ticket|class|course|tour|shop|store|restaurant|train|bus|flight|gym|apartment|place|repair|job|meeting|bike|cleaning|deposit|report|hotel|teacher|house|medicine|membership|ride',SING=`it|he|she|this|that|(?:the|a|an|your|my) (?:\\w+ )?(?:${ONE})`;
const WHQ=`(?:how much|how many \\w+|how long|how often|how far|how old|how big|what time|what day|what|when|where|who|which \\w+|why|how)`;
const re=(s)=>new RegExp(s);
const RULES=[
  ['verb',re(`\\b(?:do|does|did) (?:it|he|she|you|we|they|i|this|that|(?:the|a|an|your|my) (?:\\w+ )?\\w+|breakfast|lunch|checkin|checkout|class|work) (?:${VS}|${VD})\\b`),'Sau do, does, did, động từ giữ nguyên: does it cost, does it start.'],
  ['agree',re(`\\bdo (?:${SING}) (?:${V})\\b|(?<!\\b(?:i|you|we|they|it|he|she|to) (?:\\w+ )?)\\bdo (?:it|he|she) \\w`),'Với it, he, she hoặc một vật: dùng does.'],
  ['agree',/\bdoes (?:you|we|they|i) \w/,'Với you, we, they, I: dùng do.'],
  ['twice',/\b(?:do|does) (?:i|you|we|they|it|he|she) (?:can|is|are|will|should)\b/,'Đã có can, is, are, will thì không thêm do, does.'],
  ['be',re(`\\b(?:is|are) (?:it|he|she|you|they|there) (?:cost|costs|start|starts|take|takes|have|has|need|needs|include|includes|leave|leaves|come|comes)\\b|\\b(?:is|are) (?:the|your) \\w+ (?:have|has|include|includes|takes|needs|costs|starts)\\b`),'Có động từ thường thì hỏi bằng do, does, không dùng is, are.'],
  ['be',/\b(?:do|does) (?!.*\b(?:is|are|have|get|come)\b)(?:\w+ ){1,3}included\b/,'Hỏi bằng is, are: Is breakfast included?'],
  ['order',/^(?:is|are) (?:include|have|included (?:the |a |any )?\w)/,'Đặt is, are trước vật được hỏi: Is breakfast included?'],
  ['to',/\b(?:can|could|should|must|may) (?:i|you|we|it|they) to \w/,'Sau can, could, should là động từ, không có to.'],
  ['ing',/\b(?:can|could|should) (?:i|you|we|it|they) (?!bring\b|ring\b)\w{2,}ing\b/,'Sau can, could, should, động từ giữ nguyên, không thêm -ing.'],
  ['count',/\bhow many (?:money|time (?:do|does|is|will)|experience|information)\b/,'Với money, time, experience, information, dùng how much; hỏi mất bao lâu là how long.'],
  ['count',/\bhow much (?:people|persons|days|hours|minutes|students|rooms|bedrooms|pills|pages|classes|times|years|months)\b/,'Với thứ đếm được, dùng how many.'],
  ['have',/^(?!.*\bbeen\b)(?:has|have) (?:a|an|any|the|breakfast|lunch|parking|test|deposit|contract|warranty|yoga|showers?)\b/,'Hỏi “có … không” bằng Do you have…? hoặc Is there…?'],
  ['old',/\bhow (?:far|long|much|often) (?:is )?(?:cost|take|start|open|close|come|leave)\b|^(?:what time|when|where) (?:start|open|close|begin|leave|meet|finish)\b/,'Thiếu do, does và chủ ngữ: How much does it cost?']];
/* Text of one question -> {id, vi} or null. */
function wrongForm(part){
  const ind=part.startsWith('… '),t=part.replace(/^… /,'').trim();if(!t)return null;
  for(const [id,r,vi] of RULES){if(!r.test(t))continue;
    if(ind&&id==='order')continue;return{id,vi}}
  if(!ind&&!/\b(?:do|does|did|is|are|can|could|will|would|should) (?:i|you|it|we|they|the|there|that|this)\b/.test(t)&&re(`^${WHQ} (?:it|he|she|they|you|we|i|this|that|the|your|there)(?: |$)`).test(t)&&!/^how (?:about|the)\b/.test(t)){
    const have=/\b(is|are|can|will|should)\b/.exec(t);return{id:'order',vi:have?`Trong câu hỏi, ${have[1]} đứng trước chủ ngữ.`:'Thiếu do, does hoặc is, are trước chủ ngữ: How much does it cost?'}}
  return null}
/* Only a word or two, with no verb and no question word. */
const onlyWord=part=>{const t=part.replace(/^… /,'').trim();return!!t&&t.split(' ').length<=3&&!senses(t.replace(MUCH,'x')).size&&!re(`\\b(?:${AUX}|have|has|${V}|${VS}|included|how|what|when|where|who|which)\\b`).test(t)};
/* One question as it is shown at the end: {state: 'ok' | 'wrong' | 'word' | 'other', model, why}. */
function form(fact,said,part){
  const q=fact.sense[0]==='much'&&/\bit\b/.test(part||'')?[...fact.q,'How much is it?','How much does it cost?']:fact.q,whole=P.judge(q,said),j=whole.ok?whole:part&&!part.startsWith('… ')?P.judge(q,part):whole;if(j.ok)return{state:'ok',model:j.best,why:''};
  const w=wrongForm(part||'');if(w)return{state:'wrong',model:j.best,why:w.vi,id:w.id};
  return onlyWord(part||'')?{state:'word',model:fact.q[0],why:''}:{state:'other',model:j.best,why:''}}

/* ---------- the check at the end ---------- */
/* What was typed -> true, false, or null when there is no number in it. */
function check(fact,typed){
  const {k,unit}=fact.val,v=fact.got.v,t=String(typed||'').slice(0,60).toLowerCase().trim();if(k==='one')return t?t===v.toLowerCase():null;
  if(!/\d/.test(t))return null;
  if(k==='price')return!!P.KINDS.price.typed({c:Math.round(v*100)},t.replace(/\s*(đô la|đô|dollars?|usd)\b.*$/,''),'');
  if(k==='time'){const {h,m}=clock(v),am=/sáng|\ba\.?m\b/.test(t),pm=/chiều|tối|đêm|\bp\.?m\b/.test(t),x=t.replace(/\s*(buổi )?(sáng|trưa|chiều|tối|đêm)/g,'').replace(/\s*(giờ|h)?\s*rưỡi/,':30').replace(/^(\d+)\s*(?:giờ|h|g)?\s*kém\s*(\d+)(\s*(phút|p))?$/,(s,a,b)=>+b>0&&+b<60?`${(+a+23)%24}:${60-b}`:s).trim();
    if(am&&h>=12||pm&&h<12||h<12&&+(/^\d\d(?=\d\d$)|\d+/.exec(x)[0])>12&&!/^\d{3}$/.test(x))return false;return!!P.KINDS.time.typed({h:h%12||12,m},x)}
  const two=/(\d+)\s*(tiếng|giờ|h|hours?)\s*(\d+|rưỡi)?/.exec(t);if(unit==='phút'&&two)return+two[1]*60+(two[3]==='rưỡi'?30:+(two[3]||0))===v;
  const big=/^(\d+)\s*(năm|years?|tuần|weeks?)/.exec(t),by=big&&(unit==='tháng'&&/^(n|y)/.test(big[2])?12:unit==='ngày'&&/^(t|w)/.test(big[2])?7:0);if(by)return big[1]*by===v;
  return P.readNumber(t)===v}

/* ---------- saved values ---------- */
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),isNum=x=>typeof x==='number'&&isFinite(x);
function readSaved(v){const items={};if(obj(v)&&obj(v.items))for(const c of CARDS){const x=Object.hasOwn(v.items,c.id)?v.items[c.id]:null;if(obj(x)&&isNum(x.n)&&isNum(x.at)&&x.n>0)items[c.id]={n:Math.floor(x.n),at:x.at}}
  return{items,runs:(obj(v)&&Array.isArray(v.runs)?v.runs:[]).filter(x=>obj(x)&&isNum(x.at)&&CARDS.some(c=>c.id===x.card)&&(x.react==null||isNum(x.react))).slice(-90)}}
/* The card for today: one never tried, otherwise the one practised longest ago. */
const nextCard=items=>CARDS.find(c=>!items[c.id])||[...CARDS].sort((a,b)=>items[a.id].at-items[b.id].at)[0];

const A={CARDS,GROUPS,deal,norm,senses,clauses,look,reply,wrongForm,onlyWord,form,check,readSaved,nextCard};
if(node)module.exports=A;else window.AskLogic=A;
}

if(typeof window!=='undefined'){
const {$,esc,LS}=window.Studio,X=window.Talk,{T,s1,say}=X,{CARDS,GROUPS,deal,reply,form,check,readSaved,nextCard}=window.AskLogic,{firstThink,nextTarget}=window.BurstLogic;
const KEY='studio:talkask',el=$('tAsk'),saved=()=>readSaved(LS.get(KEY,null)),NAME='Bạn hỏi';
const btn=([t,a,c])=>`<button class="btn${c?' '+c:''}" data-u="${a}">${t}</button>`,pane=(title,html,btns)=>{el.innerHTML=`<h2>${title}</h2>${html}<div class="row">${btns.map(btn).join('')}</div>`;X.show('tAsk')};
let R=null,typing=false;   // R: the running round {card, facts, turns, got: fact id -> turn, ask, last, again, target, live}

/* ---------- choosing ---------- */
function home(){
  X.stop();R=null;const {items,runs}=saved(),n=nextCard(items);
  pane(NAME,`<p>Ở đây bạn là người hỏi. Bạn cần tìm ra vài điều, người kia biết nhưng chỉ trả lời đúng điều bạn hỏi. Cuối bài có vài câu kiểm tra xem bạn nghe được gì.</p><div class="row"><button class="btn hot" data-c="${n.id}">${esc(n.vi)}</button></div>
   ${GROUPS.map(([g,name])=>`<p class="tcap">${name}</p><div class="tsc">${CARDS.filter(c=>c.g===g).map(c=>`<button class="card" data-c="${c.id}"><b>${esc(c.vi)}</b><span>Hỏi ${esc(c.who)}${items[c.id]?` · đã làm ${items[c.id].n} lần`:''}</span></button>`).join('')}</div>`).join('')}${X.chart(runs,'Thời gian trước khi hỏi')}`,[['Quay lại','out']])}
function brief(id){
  X.stop();const card=CARDS.find(c=>c.id===id);if(!card)return home();R={card,live:false};
  pane(esc(card.vi),`<p>${esc(card.scene)} Bạn nói chuyện với ${esc(card.who)}.</p><p class="tcap">Bạn cần hỏi</p><ol class="tgl">${card.facts.map(x=>`<li>${esc(x.vi)}</li>`).join('')}</ol>
   <p class="hint">Hỏi theo thứ tự nào cũng được, mỗi lần một điều. Bấm Bắt đầu là micro mở ngay, nghĩ sẵn câu đầu tiên. Số liệu mỗi lần một khác.</p><label class="bq-t"><input type="checkbox" id="akType"${typing?' checked':''}> Gõ thay vì nói</label>`,[['Bắt đầu <kbd>Space</kbd>','go','hot'],['Tình huống khác','home']])}

/* ---------- a round ---------- */
async function go(){
  X.unlock();const b=$('akType');if(b)typing=b.checked;X.stop();const k=T.tok,card=R.card;
  R={card,facts:deal(card,Date.now()%2147483647),turns:[],got:new Map(),ask:[],last:'',again:0,quiet:0,hint:'',note:'',target:firstThink(saved().runs.filter(x=>x.react!=null).map(x=>x.react)),live:true,fresh:true};
  if(!typing){pane(esc(card.vi),'<div class="tst" role="status">Cho phép micro nếu trình duyệt hỏi…</div>',[['Dừng','home']]);const ok=await X.mic();if(k!==T.tok)return;if(!ok){typing=true;R.note='Không dùng được micro nên bài này chuyển sang gõ.'}}
  view();turn(0,'Bạn hỏi trước đi.')}
const st=t=>{const e=$('akSt');if(e)e.textContent=t},left=()=>R.facts.filter(x=>!R.got.has(x.id));
/* The list, the last thing that happened (in Vietnamese: what the partner said is only heard) and the buttons. */
function view(){
  const r=R;el.innerHTML=`<div class="hd"><b>${esc(r.card.vi)}</b><span>Đã hỏi ${r.got.size}/${r.facts.length}</span></div><ul class="ak-l" data-focus tabindex="-1" aria-label="Những điều cần hỏi">${r.facts.map(x=>`<li class="${r.got.has(x.id)?'ok':''}"><span aria-hidden="true">${r.got.has(x.id)?'✓':'○'}</span> ${esc(x.vi)}${r.got.has(x.id)?'<span class="ak-h">, đã hỏi</span>':''}</li>`).join('')}</ul>
   <div class="ak-n" id="akNote" role="status">${note()}</div><div class="tbar" id="akBar" aria-hidden="true" hidden><i></i></div><div class="tst" id="akSt"></div>
   <div class="row">${typing?'':btn(['■ Nói xong <kbd>Space</kbd>','press','rec'])}${r.last?btn(['🔊 Nghe lại','replay']):''}${left().length?btn(['Gợi ý câu hỏi','hint']):''}<form class="tin" id="akForm"><input id="akTxt" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200" placeholder="${typing?'Gõ câu hỏi tiếng Anh…':'Hoặc gõ câu hỏi…'}" aria-label="Gõ câu hỏi"><button class="btn" type="submit">Hỏi</button></form>${typing?btn(['🎙 Dùng micro','mic']):''}${btn(['Dừng','end'])}</div>`;
  if(el.hidden)X.show('tAsk');const i=$('akTxt'),hold=()=>{if(T.state==='listen'){X.stop();T.state='type';$('akBar').hidden=true;st('Gõ xong bấm Enter, hoặc bấm Nói.');talkBtn(false)}};
  i.onfocus=hold;i.oninput=()=>{if(i.value.trim())hold()};
  $('akForm').onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(!t||!/^(speak|listen|type)$/.test(T.state))return;X.stop();heard(t,null,true)};
  (typing?i:el.querySelector('.ak-l')).focus({preventScroll:true})}
const note=()=>[R.note?`<p class="hint">${R.note}</p>`:'',R.hint?`<p>${esc(R.hint.vi)}: ${say(R.hint.q)} <b lang="en">${esc(R.hint.q)}</b></p>`:''].join(''),setNote=()=>{const n=$('akNote');if(n)n.innerHTML=note()};
const talkBtn=on=>{const b=el.querySelector('[data-u=press]');if(b){b.innerHTML=on?'■ Nói xong <kbd>Space</kbd>':'● Nói <kbd>Space</kbd>';b.className='btn '+(on?'rec':'pri')}};
/* The learner's turn. from: when the partner's voice ended (0: not known); a new round starts when the list appears. */
function turn(from,text,again){
  const r=R;if(typing||$('akTxt').value.trim()){T.state='type';talkBtn(false);st(typing?'Gõ câu hỏi rồi bấm Enter.':'Gõ xong bấm Enter, hoặc bấm Nói.');return}
  if(r.fresh){from=performance.now();r.fresh=false}if(again||r.hint)from=0;
  const g=r.target,bar=$('akBar');let sound=false;T.state='listen';talkBtn(true);st(again?text:'🎙 …');
  X.hear(from,{live(x,ms,loud,end){const w=ms/1000;sound=sound||loud;if(!X.ending(bar,end)){bar.hidden=!from||!!x||loud;if(!bar.hidden){bar.firstElementChild.style.width=Math.min(100,w/g*100)+'%';bar.classList.toggle('late',w>g)}}
      if(x||loud||!again)st(x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':`🎙 ${text||'Hỏi tiếp đi.'}${from?` ${s1(w)} / ${s1(g)}`:''}`);if(!x&&ms>(loud?20000:12000)&&T.hear)T.hear.finish()},
    closing(){T.state='wait';bar.hidden=true},fail(m){typing=true;r.note=esc(m);view();turn(0)},
    done(said,react){if(said){r.quiet=0;return heard(said,react)}if((r.quiet+=sound?0.5:1)>=2)return rest();turn(0,'Chưa nghe ra chữ nào. Nói lại nhé.',true)}})}
async function heard(said,react,typed){
  const r=R,a=reply(r.card,r.facts,said,{ask:r.ask,last:r.last}),quoted=`${typed?'Bạn gõ':'Máy nghe'}: <span lang="en">${esc(said)}</span>`,t={said,react,typed:!!typed,kind:a.kind,hint:!!r.hint};r.turns.push(t);
  if(react!=null&&!typed)r.target=nextTarget(r.target,react);
  if(a.kind==='answer')a.facts.forEach((x,i)=>{if(!r.got.has(x.id)){const first=a.yes?r.first||{said,part:''}:{said,part:a.parts[i]};r.got.set(x.id,{...first,typed:t.typed,react:i?null:react,hint:t.hint,unclear:!!a.yes||r.ask.some(y=>y.id===x.id)})}});
  if(a.kind==='clarify')r.first={said,part:''};if(a.kind==='again')r.again++;
  if(a.kind!=='again')r.ask=a.kind==='clarify'?a.facts:[];if(a.kind==='answer')r.last=a.say;
  r.hint='';r.note=quoted+({answer:'',again:'',end:'',hello:'',clarify:'<br>Người kia chưa chắc bạn hỏi gì. Nghe rồi trả lời Yes, No, hoặc hỏi lại cho rõ.',no:'<br>Hỏi lại đi.',off:'<br>Người kia không biết chuyện này. Hỏi những điều trong danh sách.',lost:'<br>Người kia không hiểu. Hỏi lại nhé.'})[a.kind];
  view();const done=!left().length||a.kind==='end';voice(a.say,done)}
/* The partner says it; then the learner's turn, or the check when everything was asked. */
async function voice(text,done){
  const k=T.tok;T.state='speak';talkBtn(false);st('🔊 Đang nghe trả lời…');const b=el.querySelector('[data-u=press]');if(b)b.innerHTML='Ngắt lời <kbd>Space</kbd>';
  const end=await X.speak(text,X.level().rate);if(k!==T.tok)return;
  if(done){T.state='next';st('Đã hỏi xong. Bấm Nghe lại nếu cần, hoặc làm phần kiểm tra.');const p=el.querySelector('[data-u=press]'),e=el.querySelector('[data-u=end]');if(p){p.innerHTML='Kiểm tra <kbd>Space</kbd>';p.className='btn hot'}if(p)e.hidden=true;else{e.textContent='Kiểm tra';e.className='btn hot';e.focus({preventScroll:true})}return}
  turn(end)}
/* The first question still to ask, in English. Its time does not count. */
function hint(){const r=R,x=left()[0];if(!x||!/^(speak|listen|type|next)$/.test(T.state))return;X.stop();r.hint={vi:x.vi,q:x.q[0]};r.fresh=false;setNote();turn(0,'Hỏi câu này đi.')}
function rest(){X.stop();R.live=false;pane(esc(R.card.vi),'<p>Đang tạm dừng vì không nghe thấy bạn nói.</p>',[['Tiếp tục','resume','hot'],['Kết thúc','end']])}

/* ---------- the check ---------- */
const mean=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:null;
function finish(){
  X.stop();const r=R;r.live=false;r.hint='';if(!r.turns.length)return brief(r.card.id);if(r.at)return r.quiz?result():quiz();
  const v=saved(),ms=r.turns.filter(t=>t.react!=null).map(t=>t.react),avg=mean(ms);r.at=Date.now();r.avg=avg;r.old=v.runs.findLast(x=>x.react!=null);
  r.rows=r.facts.map(x=>{const g=r.got.get(x.id);return{x,g,form:g?g.part||!g.unclear?form(x,g.said,g.part):{...form(x,g.said,''),...(form(x,g.said,'').state==='ok'?{}:{state:'unclear'})}:null}});
  v.items[r.card.id]={n:(v.items[r.card.id]||{n:0}).n+1,at:r.at};v.runs=[...v.runs,{at:r.at,card:r.card.id,react:avg==null?null:Math.round(avg*100)/100,asked:r.got.size,n:r.facts.length,quiz:0,ok:0,bad:r.rows.filter(x=>x.form&&x.form.state==='wrong').length,again:r.again}].slice(-90);LS.set(KEY,v);
  if(r.got.size)quiz();else result()}
const kindHint={price:'ví dụ 45',time:'ví dụ 14:30',num:'gõ số'};
function quiz(){
  const r=R,l=r.rows.filter(x=>x.g);r.live=false;
  pane('Bạn nghe được gì?',`<p class="hint">Trả lời theo điều người kia vừa nói. Chưa chắc thì bấm 🔊 để nghe lại, app có đếm số lần.</p><form id="akQuiz" class="ak-q">${l.map(({x},i)=>{const q=`<span id="akQ${i}">${esc(x.ask)}</span> <button class="btn say" type="button" data-a="${esc(x.id)}" aria-label="Nghe lại câu trả lời: ${esc(x.vi)}">🔊</button>`;
    return x.val.k==='one'?`<fieldset aria-labelledby="akQ${i}"><p>${q}</p><div class="ak-o">${x.val.all.map((o,j)=>`<label><input type="radio" name="q${i}" value="${esc(o.vi)}"> ${esc(o.vi)}</label>`).join('')}</div></fieldset>`
      :`<div><p>${q}</p><span class="ak-i"><input name="q${i}" autocomplete="off" inputmode="text" maxlength="40" aria-labelledby="akQ${i}" placeholder="${x.val.k==='num'?'gõ số':kindHint[x.val.k]}"> ${x.val.k==='price'?'đô':esc(x.val.unit||'')}</span></div>`}).join('')}<div class="tst" id="akSt" role="status"></div><div class="row"><button class="btn hot" type="submit">Chấm</button></div></form>`,[]);
  $('akQuiz').onsubmit=e=>{e.preventDefault();const d=new FormData(e.target),a=l.map((_,i)=>String(d.get('q'+i)||'').trim()),bad=l.findIndex(({x},i)=>a[i]&&check(x,a[i])===null);
    if(bad>=0){$('akSt').textContent='Gõ bằng chữ số nhé.';e.target.querySelector(`[name=q${bad}]`).focus();return}
    X.stop();l.forEach((q,i)=>{q.typed=a[i];q.ok=!!a[i]&&check(q.x,a[i])===true});r.quiz=true;const v=saved(),run=v.runs.find(x=>x.at===r.at);if(run){run.quiz=l.length;run.ok=l.filter(q=>q.ok).length;run.again=r.again;LS.set(KEY,v)}result()}}

/* ---------- the end ---------- */
const STATE={ok:()=>'<span class="ak-ok">✓ Câu hỏi đúng.</span>',wrong:f=>`<span class="ak-bad">Sai cấu trúc.</span> ${esc(f.why)}`,word:()=>'Người kia hiểu, nhưng đây mới là một vài từ, chưa phải câu hỏi.',other:()=>'App không thấy lỗi chắc chắn. So với câu mẫu:',unclear:()=>'Người kia phải hỏi lại mới hiểu. Câu mẫu:'};
function result(){
  X.stop();const r=R,done=r.rows.filter(x=>x.g),ok=done.filter(x=>x.ok).length,wrong=done.filter(x=>x.form.state==='wrong');r.wrong=wrong;
  pane(esc(r.card.vi),`<div class="tsum"><div><b>${done.length}/${r.facts.length}</b>điều đã hỏi được</div><div><b>${r.quiz?`${ok}/${done.length}`:'–'}</b>nghe đúng câu trả lời</div><div><b>${r.avg!=null?s1(r.avg):'–'}</b>trước khi hỏi${r.avg!=null&&r.old?` (lần trước ${s1(r.old.react)})`:''}</div><div><b>${r.again}</b>lần nghe lại</div></div>
   <ul class="tph ak-r">${r.rows.map(({x,g,form:f,ok,typed})=>g?`<li>${say(f.model,'Nghe câu mẫu')}<span><b>${esc(x.vi)}</b>${g.react!=null?` <span class="hint">${s1(g.react)}</span>`:''}${g.hint?' <span class="hint">có xem gợi ý</span>':''}<br><span class="hint">${g.typed?'Bạn gõ':'Máy nghe'}:</span> <span lang="en">${esc(g.said)}</span><br>${STATE[f.state](f)}${f.state==='ok'?'':`<br><span class="ak-m" lang="en">${f.state==='wrong'?X.mark(f.model,g.said):esc(f.model)}</span>`}
     <br><span class="hint">Trả lời:</span> <span lang="en">${esc(x.got.en)}</span>${r.quiz?ok?' <span class="ak-ok">✓ nghe đúng</span>':` <span class="ak-bad">${typed?`Bạn ghi: ${esc(typed)}`:'Bạn bỏ trống'}. Đúng là: ${esc(x.got.vi)}</span>`:''}</span></li>`
     :`<li>${say(x.q[0],'Nghe câu mẫu')}<span><b>${esc(x.vi)}</b> <span class="hint">chưa hỏi</span><br><span class="ak-m" lang="en">${esc(x.q[0])}</span></span></li>`).join('')}</ul>${X.chart(saved().runs,'Thời gian trước khi hỏi')}`,
   [['Làm lại với số liệu khác','go','hot'],...(wrong.length&&!r.kept?[[`Lưu ${wrong.length} câu sai vào Sổ câu sai`,'keep']]:[]),['Tình huống khác','home'],['Quay lại','out']])}
function keep(b){for(const {x,g,form:f} of R.wrong)X.keep({better:f.model,said:g.said,why:f.why,vi:'Hỏi '+x.vi},{vi:R.card.vi});R.kept=true;b.disabled=true;b.textContent='✓ Đã lưu vào Sổ câu sai'}

function press(){if(T.state==='listen'){if(T.hear)T.hear.finish()}else if(T.state==='speak')X.hush();else if(T.state==='next')finish();else if(T.state==='type'&&!typing){X.unlock();X.hush();$('akTxt').value='';turn(0,'🎙 Nói đi!',true)}}
X.askHome=home;
X.tools.push({id:'ask',label:`🙋 ${NAME}`,title:'Hỏi để tìm ra giá, giờ, địa điểm…',open:home});
X.spaces.push(()=>{if(el.hidden||!R||!R.live)return false;press();return true});
el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||e.detail>1)return;const a=b.dataset.u;if($('akType'))typing=$('akType').checked;
  if(b.dataset.c)return brief(b.dataset.c);if(b.dataset.a){const x=R.facts.find(y=>y.id===b.dataset.a);X.unlock();X.stop();R.again++;return void X.speak(x.got.en,X.level().rate)}
  if(a==='out')return X.pick();if(a==='home')return home();if(!R)return;
  if(a==='go')go();else if(a==='press')press();else if(a==='end')finish();else if(a==='hint')hint();else if(a==='keep')keep(b);
  else if(a==='replay'){if(!/^(speak|listen|type|next)$/.test(T.state))return;const done=T.state==='next'||!left().length;X.unlock();X.stop();R.again++;voice(R.last,done)}
  else if(a==='resume'){X.unlock();R.quiet=0;R.live=true;R.note='';view();turn(0,'Hỏi tiếp đi.',true)}
  else if(a==='mic'){X.unlock();X.stop();typing=false;R.note='';const all=!left().length;view();all?voice(R.last,true):turn(0,'🎙 Nói đi!',true)}});
}
