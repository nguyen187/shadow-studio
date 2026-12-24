/* Tab Hội thoại: grammar and number reflexes. "Đổi câu": hear a sentence, see a cue in Vietnamese, say the changed sentence at once.
   "Số và giờ": see a number and say it, or hear it and type it. No model is needed. The first block only computes
   (tests/talk/pattern.test.js), the second is the page and plugs into window.Talk.
   Key: studio:talkpattern {items:{skill:{box,due,n}}, runs:[…], pick:{g,k,dir}}. */
{
const {after}=typeof window!=='undefined'?window.BurstLogic:require('./talk-burst.js');
/* ---------- sentences ----------
   = group | level | name        # skill | cue | rule        sentence [cue, if not the skill's] > model answer / other right answers
   {a|b} takes one of them. ~a|b: a time that may stand at the end or at the front; an empty one may be left out.
   In answers 's is "is" ("has" is written out). Contractions are the grader's work, so they are not listed. */
const BANK=`
= do | 1 | Do, does: hỏi và phủ định
# doesq | hỏi lại | Với he, she, it: đặt Does lên đầu và bỏ -s ở động từ.
She works here. > Does she work here?
He likes coffee. > Does he like coffee?
She speaks English. > Does she speak English?
It costs a lot. > Does it cost a lot?
He has a car. > Does he have a car? / Has he got a car?
She needs help. > Does she need {help|any help}?
The bus stops here. > Does the bus stop here?
This train goes to the airport. > Does this train go to the airport?
# doq | hỏi lại | Với you, we, they: đặt Do lên đầu, động từ giữ nguyên.
They live near here. > Do they live near here?
You drink coffee. > Do you drink coffee?
You like your job. > Do you like your job?
They speak English. > Do they speak English?
You know him. > Do you know him?
Your parents live here. > Do your parents live here?
You have a reservation. > Do you have a reservation? / Have you got a reservation?
# doesn | phủ định | Với he, she, it: dùng doesn't và bỏ -s ở động từ.
He eats meat. > He doesn't eat meat. / He doesn't eat any meat.
She drives to work. > She doesn't drive to work.
He knows the answer. > He doesn't know the answer.
It works. > It doesn't work.
She lives with her parents. > She doesn't live with her parents.
He watches TV. > He doesn't watch TV.
The store opens on Sundays. > The store doesn't open on Sundays.
She has a brother. > She doesn't have a brother. / She doesn't have any brothers. / She has no brothers. / She hasn't got a brother.
# dont | phủ định | Với I, you, we, they: thêm don't trước động từ.
I like spicy food. > I don't like spicy food.
I know her. > I don't know her.
They work here. > They don't work here.
I understand. > I don't understand.
We live in the city. > We don't live in the city.
I need a bag. > I don't need a bag.
We have a car. > We don't have a car. / We haven't got a car. / We have no car.
= s3 | 1 | Thêm -s với he, she, it
# s3a | đổi thành: cô ấy | Với he, she, it, động từ ở hiện tại phải thêm -s.
I work in a bank. > She works in a bank.
I like this song. [đổi thành: anh ấy] > He likes this song.
I live alone. [đổi thành: mẹ tôi] > My {mom|mother} lives alone.
They start at eight. > She starts at eight.
We play soccer. [đổi thành: anh ấy] > He plays soccer.
I walk to work. [đổi thành: bố tôi] > My {dad|father} walks to work.
I speak a little French. > She speaks a little French.
They need a break. [đổi thành: anh ấy] > He needs a break.
# s3b | đổi thành: cô ấy | Với he, she, it: have thành has, go thành goes, do thành does, study thành studies, watch thành watches.
I have two kids. > She has two kids. / She has got two kids.
I go to bed early. [đổi thành: anh ấy] > He goes to bed early.
I watch the news every night. > She watches the news every night.
I do yoga. > She does yoga.
I study at night. [đổi thành: anh ấy] > He studies at night.
I finish at five. > She finishes at five.
We wash the car on Sundays. [đổi thành: anh ấy] > He washes the car on Sundays.
They try hard. [đổi thành: anh ấy] > He tries hard.
# s3c | đổi thành: họ | Với I, you, we, they, động từ ở hiện tại không có -s.
She works at home. > They work at home.
He goes to school by bus. [đổi thành: chúng tôi] > We go to school by bus.
She has a dog. > They have a dog. / They have got a dog.
He does the dishes. [đổi thành: tôi] > I do the dishes.
My brother lives in Canada. [đổi thành: bố mẹ tôi] > My parents live in Canada.
She watches a lot of movies. > They watch a lot of movies.
He teaches math. [đổi thành: tôi] > I teach math.
# s3d | đổi thành: cô ấy | Với he, she, it: don't thành doesn't, động từ sau đó không có -s.
I don't eat meat. > She doesn't eat meat.
I don't have time. [đổi thành: anh ấy] > He doesn't have time.
I don't know. > She doesn't know.
They don't work on Sundays. [đổi thành: anh ấy] > He doesn't work on Sundays.
We don't drive. [đổi thành: bố tôi] > My {dad|father} doesn't drive.
I don't like loud music. [đổi thành: mẹ tôi] > My {mom|mother} doesn't like loud music.
= be | 1 | Am, is, are
# beq | hỏi lại | Câu có am, is, are: đưa nó lên đầu để hỏi, không dùng do hay does.
She's at home. > Is she at home?
They're ready. > Are they ready?
You're busy. > Are you busy?
He's from Canada. > Is he from Canada?
It's far from here. > Is it far from here?
The room is clean. > Is the room clean?
This seat is free. > Is this seat free?
Your keys are on the table. > Are your keys on the table?
# ben | phủ định | Câu có am, is, are: thêm not ngay sau nó, không dùng don't hay doesn't.
I'm hungry. > I'm not hungry.
She's here. > She's not here.
They're late. > They're not late.
It's expensive. > It's not expensive.
We're ready. > We're not ready.
The food is cold. > The food isn't cold.
He's my boss. > He's not my boss.
My hands are clean. > My hands aren't clean.
# bes | đổi thành: họ | I đi với am, he, she, it đi với is, you, we, they đi với are; không được bỏ nó trước tính từ.
I'm busy. > They're busy.
I'm a teacher. [đổi thành: cô ấy] > She's a teacher.
We're tired. [đổi thành: tôi] > I'm tired.
He's at work. [đổi thành: chúng tôi] > We're at work.
They're from Vietnam. [đổi thành: anh ấy] > He's from Vietnam.
I'm afraid of dogs. [đổi thành: cô ấy] > She's afraid of dogs.
She's good at math. [đổi thành: tôi] > I'm good at math.
I'm hungry. [đổi thành: bọn trẻ] > The {kids|children} are hungry.
= past | 1 | Quá khứ
# pastr | hôm qua | Việc đã xong trong quá khứ: phần lớn động từ thêm -ed, giống nhau với mọi chủ ngữ.
She works late. > She worked late ~yesterday.
I cook dinner. > I cooked dinner ~yesterday.
He calls me. > He called me ~yesterday.
They play tennis. > They played tennis ~yesterday.
I walk home. > I walked home ~yesterday.
She stays at home. > She stayed {at home|home} ~yesterday.
We talk on the phone. > We talked on the phone ~yesterday.
It rains a lot. > It rained a lot ~yesterday.
# pasti | hôm qua | Nhiều động từ hay dùng có dạng quá khứ riêng, không thêm -ed: go thành went, buy thành bought.
I go to work by bus. > I went to work by bus ~yesterday.
We eat out. > We ate out ~yesterday.
I see her at the gym. > I saw her at the gym ~yesterday.
She buys some bread. > She bought some bread ~yesterday.
I get up early. > I got up early ~yesterday.
They come home late. > They came home late ~yesterday.
I drink too much coffee. > I drank too much coffee ~yesterday.
We have a meeting. > We had a meeting ~yesterday.
He leaves at six. > He left at six ~yesterday.
I take the train. > I took the train ~yesterday.
# pastb | hôm qua | Quá khứ của am, is là was; của are là were.
I'm tired. > I was tired ~yesterday.
They're busy. > They were busy ~yesterday.
She's sick. > She was sick ~yesterday.
The store is closed. > The store was closed ~yesterday.
We're at home. > We were at home ~yesterday.
It's cold. > It was cold ~yesterday.
You're late. > You were late ~yesterday.
My kids are at school. > My kids were at school ~yesterday.
# didq | hỏi lại | Hỏi về quá khứ: đặt Did lên đầu và đưa động từ về nguyên thể.
She went home. > Did she go home?
They called. > Did they call?
You slept well. > Did you sleep well?
He paid the bill. > Did he pay the bill?
You saw the email. > Did you see the email?
She took the bus. > Did she take the bus?
They had lunch. > Did they have lunch?
It worked. > Did it work?
# didn | phủ định | Phủ định trong quá khứ: didn't rồi đến động từ nguyên thể.
I saw him. > I didn't see him.
She came to the party. > She didn't come to the party.
We had time. > We didn't have time. / We didn't have any time. / We had no time.
He told me. > He didn't tell me.
I bought it. > I didn't buy it.
I slept well. > I didn't sleep well.
She did her homework. > She didn't do her homework.
They worked yesterday. > They didn't work ~yesterday.
# wasq | hỏi lại | Câu có was, were: đưa nó lên đầu để hỏi, thêm not để phủ định, không dùng did.
You were at home. > Were you at home?
She was late. [phủ định] > She wasn't late.
The food was good. > Was the food good?
They were angry. [phủ định] > They weren't angry.
It was expensive. > Was it expensive?
We were ready. [phủ định] > We weren't ready.
He was at work. > Was he at work?
= noun | 1 | A, an và số nhiều
# plur | số lượng: hai | Từ hai trở lên thì danh từ thêm -s hoặc -es.
I have a cat. > I have two cats. / I have got two cats.
She bought a ticket. > She bought two tickets.
We need a table. > We need two tables.
I ate an apple. > I ate two apples.
He has a brother. > He has two brothers. / He has got two brothers.
I sent an email. > I sent two emails.
She has a box. > She has two boxes. / She has got two boxes.
I met a friend. > I met two friends.
# pluri | số lượng: hai | Một số danh từ có số nhiều riêng: child thành children, person thành people, man thành men, tooth thành teeth.
They have a child. > They have two {children|kids}. / They have got two {children|kids}.
I saw a man outside. > I saw two men outside.
A woman called. > Two women called.
I know a person here. > I know two people here.
He broke a tooth. > He broke two teeth.
We need a knife. > We need two knives.
We saw a mouse. > We saw two mice.
# an | an | Dùng an trước âm nguyên âm (an hour, an apple), dùng a trước các âm còn lại (a uniform, a new house).
I need a pen. [thay bằng: umbrella (ô)] > I need an umbrella.
She ate a banana. [thay bằng: apple (táo)] > She ate an apple.
He's a teacher. [thay bằng: engineer (kỹ sư)] > He's an engineer.
I have a meeting. [thay bằng: interview (phỏng vấn)] > I have an interview. / I have got an interview.
It's an old house. [thay bằng: new (mới)] > It's a new house.
I'll be there in a minute. [thay bằng: hour (tiếng)] > I'll be there in {an|one} hour.
It's an easy test. [thay bằng: hard (khó)] > It's a hard test.
This is a hospital. [thay bằng: university (trường đại học)] > This is a university.
# many | many | Many đi với thứ đếm được (many friends), much đi với thứ không đếm được (much time, much water).
How much money do you have? [thay bằng: friends (bạn)] > How many friends do you have?
How many cups do you need? [thay bằng: water (nước)] > How much water do you need?
How much time do we have? [thay bằng: days (ngày)] > How many days do we have?
I don't have much money. [thay bằng: friends (bạn)] > I don't have many friends.
There aren't many cars today. [thay bằng: traffic (xe cộ)] > There isn't much traffic today.
How much sugar do you want? [thay bằng: eggs (trứng)] > How many eggs do you want?
We don't have many chairs. [thay bằng: space (chỗ trống)] > We don't have much space.
# these | số nhiều | Số nhiều của this là these, của that là those; danh từ và động từ cũng đổi theo.
This shoe is too small. > These shoes are too small.
That book is mine. > Those books are mine.
This box is heavy. > These boxes are heavy.
That car is expensive. > Those cars are expensive.
Is this key yours? > Are these keys yours?
That child is loud. > Those {children|kids} are loud.
Is that bag yours? > Are those bags yours?
= there | 1 | There is, there are
# thereq | hỏi lại | Hỏi “có … không”: Is there với một thứ, Are there với nhiều thứ.
There's a bank near here. > Is there a bank near here?
There are two beds in the room. > Are there two beds in the room?
There's a problem. > Is there a problem?
There's an elevator. > Is there an elevator?
There are taxis outside. > Are there {any|} taxis outside?
There's a gym in the hotel. > Is there a gym in the hotel?
There was a meeting yesterday. > Was there a meeting yesterday?
# theren | phủ định | Nói “không có”: There isn't với một thứ hoặc thứ không đếm được, There aren't với nhiều thứ.
There's a problem. > There isn't {a|any} problem. / There's no problem.
There's a train tonight. > There isn't a train tonight. / There's no train tonight. / There aren't any trains tonight. / There are no trains tonight.
There are seats left. > There aren't any seats left. / There are no seats left.
There are cars outside. > There aren't any cars outside. / There are no cars outside.
There's a pharmacy near here. > There isn't a pharmacy near here. / There's no pharmacy near here. / There aren't any pharmacies near here. / There are no pharmacies near here.
There's milk in the fridge. > There isn't any milk in the fridge. / There's no milk in the fridge.
There was a line. > There wasn't a line. / There was no line. / There wasn't any line.
# therep | số lượng: hai | Nhiều thứ thì dùng There are (quá khứ: There were) và danh từ số nhiều.
There's a chair in the room. > There are two chairs in the room.
There's a message for you. > There are two messages for you.
There's a child in the pool. > There are two {children|kids} in the pool.
There's a person ahead of me. > There are two people ahead of me.
There's a bathroom upstairs. > There are two bathrooms upstairs.
There was a mistake in the bill. > There were two mistakes in the bill.
There's a meeting today. > There are two meetings today.
= now | 2 | Đang làm và làm thường ngày
# nowc | đang làm lúc này | Việc đang xảy ra: am, is, are + động từ thêm -ing, thiếu một trong hai là sai.
She cooks dinner. > She's cooking dinner ~right now|now|at the moment|.
I read the news. > I'm reading the news ~right now|now|at the moment|.
They have lunch. > They're having lunch ~right now|now|at the moment|.
He talks on the phone. > He's talking on the phone ~right now|now|at the moment|.
I wait for the bus. > I'm waiting for the bus ~right now|now|at the moment|.
It rains. > It's raining ~right now|now|at the moment|.
We watch a movie. > We're watching a movie ~right now|now|at the moment|.
I write an email. > I'm writing an email ~right now|now|at the moment|.
# nowh | mỗi ngày | Việc lặp lại hằng ngày: dùng động từ thường, không có am, is, are và -ing.
She's cooking dinner. > She cooks dinner ~every day.
I'm walking to work. > I walk to work ~every day.
He's watching TV. > He watches TV ~every day.
They're studying English. > They study English ~every day.
We're having lunch together. > We have lunch together ~every day.
He's doing the dishes. > He does the dishes ~every day.
I'm taking the bus. > I take the bus ~every day.
She's driving to work. > She drives to work ~every day.
# nowq | hỏi lại | Hỏi việc đang làm: đưa am, is, are lên đầu, giữ nguyên -ing, không dùng do hay does.
She's working. > Is she working?
You're listening. > Are you listening?
They're waiting outside. > Are they waiting outside?
It's raining. > Is it raining?
He's sleeping. > Is he sleeping?
You're using this chair. > Are you using this chair?
You're leaving. > Are you leaving?
= wh | 2 | Hỏi với what, where, when, who
# whdo | hỏi | Sau từ để hỏi vẫn cần do hoặc does, và động từ không có -s.
She lives in Boston. [hỏi: ở đâu] > Where does she live?
He works at a bank. [hỏi: ở đâu] > Where does he work?
They open at nine. [hỏi: mấy giờ] > {What time|When|At what time} do they open?
It costs ten dollars. [hỏi: bao nhiêu tiền] > How much does it cost? / How much is it? / What does it cost?
She goes to the gym twice a week. [hỏi: bao lâu một lần] > How often does she go to the gym?
He wants a new phone. [hỏi: cái gì] > What does he want?
They live with a friend. [hỏi: với ai] > {Who|Whom} do they live with? / With whom do they live?
The class starts at six. [hỏi: mấy giờ] > {What time|When|At what time} does the class start?
# whdid | hỏi | Hỏi về quá khứ: từ để hỏi + did + động từ nguyên thể.
She went home at six. [hỏi: mấy giờ] > {What time|When|At what time} did she go home?
They stayed at a hotel. [hỏi: ở đâu] > Where did they stay?
He bought a jacket. [hỏi: cái gì] > What did he buy?
They met last year. [hỏi: khi nào] > When did they meet?
You paid fifty dollars. [hỏi: bao nhiêu tiền] > How much did you pay?
He left because he was tired. [hỏi: tại sao] > Why did he leave?
You went with a friend. [hỏi: với ai] > {Who|Whom} did you go with? / With whom did you go?
She got here by bus. [hỏi: bằng cách nào] > How did she get here?
# whsub | hỏi: ai | Khi hỏi chính người làm việc đó (ai gọi, cái gì xảy ra) thì không dùng do, does, did.
My brother called. > Who called?
Tom broke the window. > Who broke the window?
My sister lives here. > Who lives here?
Something happened. [hỏi: chuyện gì] > What happened?
The manager said that. > Who said that?
My mom made this cake. > Who made this cake?
Anna wants coffee. > Who wants coffee?
Ten people came. [hỏi: bao nhiêu người] > How many people came?
= fut | 2 | Tương lai
# tom | ngày mai | Việc sẽ làm: will + động từ nguyên thể, hoặc am, is, are going to + động từ nguyên thể.
I work from home. > I'll work from home ~tomorrow. / I'm {going to work|working} from home ~tomorrow. / I'll be working from home ~tomorrow.
She calls the doctor. > She'll call the doctor ~tomorrow. / She's {going to call|calling} the doctor ~tomorrow.
I pay the bill. > I'll pay the bill ~tomorrow. / I'm {going to pay|paying} the bill ~tomorrow.
They come back. > They'll come back ~tomorrow. / They're {going to come|coming} back ~tomorrow. / They come back ~tomorrow.
I clean the kitchen. > I'll clean the kitchen ~tomorrow. / I'm {going to clean|cleaning} the kitchen ~tomorrow.
It rains. > It'll rain ~tomorrow. / It's going to rain ~tomorrow.
We have a test. > We'll have a test ~tomorrow. / We're {going to have|having} a test ~tomorrow. / We have a test ~tomorrow.
He starts a new job. > He'll start a new job ~tomorrow. / He's {going to start|starting} a new job ~tomorrow. / He starts a new job ~tomorrow.
# will | hỏi lại | Với will: đưa Will lên đầu để hỏi, dùng won't để phủ định, động từ giữ nguyên thể.
I'll be late. [phủ định] > I won't be late.
She'll come. > Will she come?
They'll help us. [phủ định] > They won't help us.
It'll take a long time. > Will it take {a long time|long}?
He'll agree. [phủ định] > He won't agree.
You'll be there. > Will you be there?
I'll forget. [phủ định] > I won't forget.
It'll hurt. > Will it hurt?
# going | hỏi lại | Với going to: chỉ đổi chỗ hoặc thêm not vào am, is, are, giữ nguyên going to.
She's going to call. > Is she going to call?
I'm going to buy it. [phủ định] > I'm not going to buy it.
It's going to rain. > Is it going to rain?
We're going to wait. [phủ định] > We're not going to wait.
You're going to tell him. > Are you going to tell him?
He's going to like it. [phủ định] > He's not going to like it.
They're going to move. > Are they going to move?
= perf | 2 | Have done: for, since
# for | đã hai năm rồi | Việc bắt đầu trước đây và vẫn còn: have hoặc has + dạng thứ ba, rồi for + khoảng thời gian.
I live here. > I've {lived|been living} here {for|} two years.
She works here. [đã ba tháng rồi] > She has {worked|been working} here {for|} three months.
We know each other. [đã mười năm rồi] > We've known each other {for|} ten years.
I have this phone. [đã một năm rồi] > I've had this phone {for|} {a|one} year.
He's sick. [đã ba ngày rồi] > He has been sick {for|} three days.
They're married. [đã năm năm rồi] > They've been married {for|} five years.
I study English. [đã sáu tháng rồi] > I've {been studying|studied} English {for|} six months.
I'm waiting. [đã một tiếng rồi] > I've {been waiting|waited} {for|} {an|one} hour.
# since | từ tháng Ba | Since + lúc bắt đầu (since March), for + khoảng thời gian (for two years); cả hai đi với have hoặc has.
I work here. > I've {worked|been working} here since March.
She lives in Boston. [từ năm ngoái] > She has {lived|been living} in Boston since last year.
I'm here. [từ thứ Hai] > I've been here since Monday.
He's busy. [từ sáng nay] > He has been busy since this morning.
We're friends. [từ hồi đại học] > We've been friends since {college|university}.
They're in the meeting. [từ chín giờ] > They've been in the meeting since nine {|o'clock}.
It's raining. [từ hôm qua] > It has been raining since yesterday. / It has rained since yesterday.
I know him. [từ năm ngoái] > I've known him since last year.
# haveq | hỏi lại | Câu có have, has + dạng thứ ba: đưa Have, Has lên đầu, không dùng do hay did.
You've eaten. > Have you eaten {|yet}?
She has left. > Has she left {|yet}?
They've finished. > Have they finished {|yet}?
You've been to Japan. > Have you {|ever} been to Japan?
He has seen this movie. > Has he {|ever} seen this movie? / Has he seen this movie yet?
You've met her. > Have you {|ever} met her? / Have you met her yet?
You've tried it. > Have you {|ever} tried it? / Have you tried it yet?
# yet | phủ định: chưa | Nói “chưa”: haven't, hasn't + dạng thứ ba, có thể thêm yet ở cuối.
I've finished. > I haven't finished {yet|}.
She has arrived. > She hasn't arrived {yet|}.
They've paid. > They haven't paid {yet|}.
I've seen it. > I haven't seen it {yet|}.
He has called me. > He hasn't called me {yet|}.
We've decided. > We haven't decided {yet|}.
The package has arrived. > The package hasn't arrived {yet|}.
I've had lunch. > I haven't {had|eaten} lunch {yet|}.
= prep | 2 | On, in, at với thời gian
# on | thứ Hai | Ngày và thứ dùng on: on Monday, on Friday night, on the weekend.
The meeting is at nine. > The meeting is {on|} Monday.
The store opens at ten. [thứ Bảy] > The store opens {on|} {Saturday|Saturdays}.
We met in the morning. [thứ Sáu] > We met {on|} Friday.
I'm free in the morning. [tối thứ Sáu] > I'm free {on|} Friday {night|evening}.
We travel in the summer. [cuối tuần] > We travel on {the weekend|weekends|the weekends}. / We travel at {the weekend|weekends}.
The party is in July. [Chủ nhật] > The party is {on|} Sunday.
# in | tháng Bảy | Tháng, mùa, năm và buổi trong ngày dùng in: in July, in the winter, in the morning.
The party is on Friday. > The party is in July.
The course starts on Monday. [tháng Chín] > The course starts in September.
We're closed on Sunday. [buổi chiều] > We're closed in the {afternoon|afternoons}.
It's cold at night. [mùa đông] > It's cold in {the winter|winter}.
I work at night. [buổi sáng] > I work in the {morning|mornings}.
She was born on a Monday. [tháng Năm] > She was born in May.
# at | 6 giờ | Giờ dùng at, và nói at noon, at night.
She gets up in the morning. > She gets up at six {|o'clock|in the morning}.
I work in the morning. [ban đêm] > I work at night.
I'll call you on Monday. [12 giờ trưa] > I'll call you at {noon|twelve|twelve o'clock|midday}.
The train leaves in the evening. [8 giờ] > The train leaves at eight {|o'clock|in the evening}.
The class starts on Tuesday. [9 giờ] > The class starts at nine {|o'clock}.
It's noisy in the morning. [ban đêm] > It's noisy at night.
# noprep | tuần trước | Trước last, next, this, tomorrow, yesterday, tonight không có on, in, at.
I saw her on Monday. > I saw her ~last week.
I'll call you at six. [tối nay] > I'll call you ~tonight|this evening.
We met in June. [năm ngoái] > We met ~last year.
The test is on Friday. [tuần sau] > The test is next week.
She left at noon. [sáng nay] > She left ~this morning.
I'm off on Monday. [ngày mai] > I'm off ~tomorrow.
The train leaves at five. [sáng mai] > The train leaves ~tomorrow morning.
= cmp | 2 | So sánh
# er | hơn | Từ ngắn: thêm -er rồi than, không dùng more: cheaper than, easier than.
This one is cheap. [hơn cái kia] > This one is cheaper than {that one|that|the other one|the other}.
My room is small. [hơn phòng của bạn] > My room is smaller than {yours|your room}.
Today is hot. [hơn hôm qua] > Today is hotter than yesterday. / Today is hotter than it was yesterday.
The bus is slow. [hơn tàu] > The bus is slower than the train.
She's tall. [hơn tôi] > She's taller than {me|I am|I}.
This test is easy. [hơn bài trước] > This test is easier than the {last|previous} {one|test}.
# more | hơn | Từ dài: more + từ đó + than, không thêm -er: more expensive than.
This phone is expensive. [hơn cái kia] > This phone is more expensive than {that one|that|the other one|the other|that phone}.
The book is interesting. [hơn phim] > The book is more interesting than the {movie|film}.
Health is important. [hơn tiền] > Health is more important than money.
This chair is comfortable. [hơn cái kia] > This chair is more comfortable than {that one|that|the other one|the other|that chair}.
Speaking is difficult. [hơn đọc] > Speaking is more difficult than reading.
# better | hơn | Good thành better, bad thành worse, không nói more good hay more bad.
Your English is good. [hơn tôi] > Your English is better than {mine|my English}.
The traffic is bad. [hơn hôm qua] > The traffic is worse than {|it was} yesterday.
This hotel is good. [hơn cái kia] > This hotel is better than {that one|that|the other one|the other|that hotel}.
The food here is good. [hơn ở nhà] > The food here is better than at home. / The food here is better than the food at home.
My cold is bad. [hơn hôm qua] > My cold is worse than {|it was} yesterday.
# est | nhất | Nhất: the + từ ngắn thêm -est, hoặc the most + từ dài; good thành the best, bad thành the worst.
This is a cheap hotel. [nhất ở đây] > This is the cheapest hotel here.
It's a big city. [nhất cả nước] > It's the {biggest|largest} city in the country.
She's a good player. [nhất đội] > She's the best player {on|in} the team.
This is an expensive dish. [nhất trong thực đơn] > This is the most expensive dish on the menu.
It was a bad day. [nhất trong năm] > It was the worst day of the year.
He's a tall student. [nhất lớp] > He's the tallest student in {the|} class.
= modal | 2 | Can, should, have to
# can | thêm: có thể | Sau can là động từ nguyên thể: không có to, không có -s.
She speaks English. > She can speak English.
He swims well. > He can swim well.
I help you. > I can help you.
It gets cold here. > It can get cold here.
We pay by card. > We can pay by card.
She drives. > She can drive.
# should | thêm: nên | Sau should là động từ nguyên thể: không có to, không có -s.
He sees a doctor. > He should see a doctor.
You take a break. > You should take a break.
She goes home. > She should go home.
We leave now. > We should leave now.
You're careful. > You should be careful.
They wait. > They should wait.
# haveto | thêm: phải | Phải: have to, với he, she, it là has to, rồi đến động từ nguyên thể.
She works late. > She {has to|must|needs to|has got to} work late.
I go now. > I {have to|must|need to|have got to} go now.
He gets up early. > He {has to|must|needs to|has got to} get up early.
We wait. > We {have to|must|need to|have got to} wait.
You're on time. > You {have to|must|need to|have got to} be on time.
They pay first. > They {have to|must|need to|have got to} pay first.
= ind | 3 | Câu hỏi nằm trong câu khác
# indbe | bắt đầu: Do you know…? | Trong câu dài, is và are đứng sau người hoặc vật: where the bank is, không phải where is the bank.
Where is the bank? > Do you know where the bank is?
What is his name? > Do you know what his name is?
How much is it? > Do you know how much it is?
Who is that man? > Do you know who that man is?
What time is it? > Do you know what time it is?
Where are the restrooms? [bắt đầu: Could you tell me…?] > {Could|Can|Would} you tell me where the restrooms are?
When is the meeting? [bắt đầu: Could you tell me…?] > {Could|Can|Would} you tell me when the meeting is?
Why is she angry? [bắt đầu: I don't know…] > I don't know why she's angry.
# inddo | bắt đầu: Do you know…? | Trong câu dài thì bỏ do, does, did, và động từ chia như câu thường: where he lives, when they left.
Where does he live? > Do you know where he lives?
What time does it open? > Do you know what time it opens?
How does this work? > Do you know how this works?
When did they leave? > Do you know when they left?
How much does this cost? [bắt đầu: Could you tell me…?] > {Could|Can|Would} you tell me how much this costs?
What did she say? [bắt đầu: I don't know…] > I don't know what she said.
Why did he quit? [bắt đầu: I don't know…] > I don't know why he quit.
Where do I pay? [bắt đầu: Could you tell me…?] > {Could|Can|Would} you tell me where {I pay|to pay|I can pay|I should pay|I need to pay|I have to pay}?
# indif | bắt đầu: Do you know…? | Câu hỏi có hay không thì nối bằng if hoặc whether, rồi đến câu thường, không đảo từ.
Is she coming? > Do you know {if|whether} she's coming?
Is the store open? > Do you know {if|whether} the store is open?
Does he speak English? > Do you know {if|whether} he speaks English?
Did they call? > Do you know {if|whether} they called?
Does this bus go downtown? > Do you know {if|whether} this bus goes downtown?
Is there a bank near here? [bắt đầu: Could you tell me…?] > {Could|Can|Would} you tell me {if|whether} there's a bank near here?
Can I park here? [bắt đầu: Could you tell me…?] > {Could|Can|Would} you tell me {if|whether} I can park here?
Are they ready? [bắt đầu: I don't know…] > I don't know {if|whether} they're ready.
= pol | 3 | Nói lịch sự hơn
# polyou | lịch sự hơn | Nhờ người khác: Could you + động từ nguyên thể, thêm please.
Open the window. > {Could|Can|Would|Will} you open the window, please? / {Would|Do} you mind opening the window?
Help me with this bag. > {Could|Can|Would|Will} you help me with this bag, please? / {Would|Do} you mind helping me with this bag?
Speak slowly. > {Could|Can|Would|Will} you speak {more slowly|slowly|slower}, please? / {Would|Do} you mind speaking {more slowly|slowly|slower}?
Wait a minute. > {Could|Can|Would|Will} you wait a minute, please? / {Would|Do} you mind waiting a minute?
Send me the address. > {Could|Can|Would|Will} you send me the address, please? / {Would|Do} you mind sending me the address?
Say that again. > {Could|Can|Would|Will} you say that again, please? / {Would|Do} you mind saying that again?
Turn down the music. > {Could|Can|Would|Will} you turn {down the music|the music down}, please? / {Would|Do} you mind turning {down the music|the music down}?
Call me back. > {Could|Can|Would|Will} you call me back, please? / {Would|Do} you mind calling me back?
# polwant | lịch sự hơn | Nói điều mình muốn: I'd like thay cho I want.
I want a coffee. > I'd like a coffee, please. / I'd like to {have|get} a coffee, please. / {Could|Can|May} I {have|get} a coffee, please?
I want to pay. > I'd like to pay, please. / {Could|Can|May} I pay, please?
I want a window seat. > I'd like a window seat, please. / I'd like to {have|get} a window seat, please. / {Could|Can|May} I {have|get} a window seat, please?
I want to book a table. > I'd like to book a table, please. / {Could|Can|May} I book a table, please?
I want to talk to the manager. > I'd like to talk to the manager, please. / {Could|Can|May} I talk to the manager, please?
I want to change my ticket. > I'd like to change my ticket, please. / {Could|Can|May} I change my ticket, please?
I want two tickets. > I'd like two tickets, please. / I'd like to {have|get|buy} two tickets, please. / {Could|Can|May} I {have|get|buy} two tickets, please?
# polgive | lịch sự hơn | Xin thứ gì: Could I have thay cho Give me.
Give me the menu. > {Could|Can|May} I {have|get|see} the menu, please? / {Could|Can|Would|Will} you {give|bring|get|show} me the menu, please? / I'd like the menu, please.
Give me a receipt. > {Could|Can|May} I {have|get} a receipt, please? / {Could|Can|Would|Will} you give me a receipt, please? / I'd like a receipt, please.
Give me your number. > {Could|Can|May} I {have|get} your number, please? / {Could|Can|Would|Will} you give me your number, please?
Give me a bag. > {Could|Can|May} I {have|get} a bag, please? / {Could|Can|Would|Will} you {give|get} me a bag, please? / I'd like a bag, please.
Give me some water. > {Could|Can|May} I {have|get} some water, please? / {Could|Can|Would|Will} you {give|bring|get} me some water, please? / I'd like some water, please.
Give me the check. > {Could|Can|May} I {have|get} the check, please? / {Could|Can|Would|Will} you {give|bring|get} me the check, please? / I'd like the check, please.
`;
/* "I'm {going to pay|paying} ~tomorrow." -> every sentence it stands for, the model answer first. */
const cap=t=>t[0].toUpperCase()+t.slice(1),low=t=>/^I\b/.test(t)?t:t[0].toLowerCase()+t.slice(1),tidy=t=>t.replace(/\s+/g,' ').replace(/ ([.,?!])/g,'$1').trim();
function expand(t){
  const m=/\{([^{}]*)\}/.exec(t);if(m)return m[1].split('|').flatMap(x=>expand(t.slice(0,m.index)+x+t.slice(m.index+m[0].length)));
  const k=/^(.*?) ~([^.?!]*)([.?!])$/.exec(t);if(!k)return[tidy(t)];
  const w=k[2].split('|');return[...w.map(x=>tidy(`${k[1]} ${x}${k[3]}`)),...w.filter(Boolean).map(x=>tidy(`${cap(x)} ${low(k[1])}${k[3]}`))]}
function readBank(src){
  const groups=[];let g,s;for(const line of src.trim().split('\n')){
    if(line.startsWith('= ')){const [id,level,name]=line.slice(2).split(' | ');groups.push(g={id,level:+level,name,skills:[]});continue}
    if(line.startsWith('# ')){const [id,cue,rule]=line.slice(2).split(' | ');g.skills.push(s={id,g:g.id,cue,rule,list:[]});continue}
    const m=/^(.*?)(?: \[(.*?)\])? > (.*)$/.exec(line);s.list.push({base:m[1],cue:m[2]||s.cue,ans:[...new Set(m[3].split(' / ').flatMap(expand))]})}
  return groups}
const GROUPS=readBank(BANK),SKILLS=GROUPS.flatMap(g=>g.skills);

/* ---------- grading a sentence ---------- */
const ONES='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '),TENS='- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/* 1482 -> "one thousand four hundred eighty two" */
function words(n){if(n<20)return ONES[n];if(n<100)return TENS[Math.floor(n/10)]+(n%10?' '+ONES[n%10]:'');
  for(const [v,w] of [[1e9,'billion'],[1e6,'million'],[1000,'thousand'],[100,'hundred']])if(n>=v)return words(Math.floor(n/v))+' '+w+(n%v?' '+words(n%v):'')}
/* Words that sound the same get one spelling: recognition picks one by chance. Different grammar never sounds the same here. */
const SAME={im:'i am',ive:'i have',id:"i'd",ill:'i will',youre:'you are',youve:'you have',youll:'you will',theyre:'they are',theyve:'they have',theyll:'they will',weve:'we have',itll:'it will',shes:"she's",hes:"he's",its:"it's",thats:"that's",theres:"there's",shell:'she will',hell:'he will',whos:"who's",wheres:"where's",whats:"what's",
  dont:'do not',doesnt:'does not',didnt:'did not',cant:'can not',cannot:'can not',wont:'will not',isnt:'is not',arent:'are not',wasnt:'was not',werent:'were not',havent:'have not',hasnt:'has not',gonna:'going to',wanna:'want to',gotta:'got to',
  two:'to',too:'to',four:'for',hear:'here',their:'there',buy:'by',bye:'by',ate:'eight',won:'one',weather:'whether',hour:'our',knew:'new',everyday:'every day',mum:'mom',mommy:'mom',mama:'mom',daddy:'dad',alright:'all right',lunchtime:'lunch time',
  um:'',uh:'',umm:'',uhm:'',er:'',erm:'',ah:'',hm:'',hmm:'',mm:'',please:'',possibly:''};
const swap=w=>Object.hasOwn(SAME,w)?SAME[w]:w,squeeze=t=>t.replace(/\s+/g,' ').trim();
/* What a sentence can stand for: 's is "is", "has" or nothing (only before an s, where it cannot be heard: "she's speaks"), 'd is "would" or "had". answer: it is ours, so 's is "is". */
function readings(t,answer){
  let s=String(t).slice(0,200).toLowerCase().replace(/[’‘`´]/g,"'").replace(/(\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)) ?[ap]\.? ?m\b\.?/g,'$1').replace(/\b(\d{1,2}):00\b/g,"$1 o'clock").replace(/\d{1,9}/g,m=>' '+words(+m)+' ').replace(/\bo' ?clock\b/g,'oclock').replace(/\bt\.\s?v\b\.?/g,'tv')
    .replace(/\bcan't\b/g,'can not').replace(/\bwon't\b/g,'will not').replace(/n't\b/g,' not').replace(/'m\b/g,' am').replace(/'re\b/g,' are').replace(/'ve\b/g,' have').replace(/'ll\b/g,' will').replace(/[^a-z' ]+/g,' ');
  s=squeeze(squeeze(s).split(' ').map(swap).join(' '));
  let out=[s];if(!answer)for(const [a,b] of [['were','we are'],['well','we will']]){const x=s.replace(new RegExp('(^|now |moment |tomorrow )'+a+' '),'$1'+b+' ');if(x!==s)out.push(x)}   // "we're" written as "were"
  for(let i=0;i<3&&out.some(x=>/'[sd]\b/.test(x));i++)out=out.flatMap(x=>{const m=/'([sd])\b/.exec(x);if(!m)return[x];
    return(m[1]==='d'?(answer?[' would']:[' would',' had']):answer?[' is']:[' is',' has',...(/^'s s/.test(x.slice(m.index))?['']:[])]).map(y=>x.slice(0,m.index)+y+x.slice(m.index+2))});
  return[...new Set(out.map(x=>squeeze(x.replace(/'/g,''))))].filter(Boolean)}
const LEAD=/^(?:(?:well|so|ok|okay|yes|yeah|no|oh|and|but|sorry|excuse me) )+/,TAIL=/(?: (?:thank you|thanks|ok|okay))+$/,keyed=new Map();
const key=a=>{let k=keyed.get(a);if(k==null)keyed.set(a,k=readings(a,true)[0]);return k};
/* Started again: "does she… does she work here". The first try must be the beginning of the same sentence. */
function hit(want,said){if(said===want)return true;const t=said.split(' ');for(let i=1;i<t.length;i++)if((want+' ').startsWith(t.slice(0,i).join(' ')+' ')&&t.slice(i).join(' ')===want)return true;return false}
/* ans: every right answer, the model first. same: it was the model. best: the right answer closest to what was said. */
function judge(ans,said){
  const all=readings(said).flatMap(s=>[s,s.replace(LEAD,''),s.replace(TAIL,''),s.replace(LEAD,'').replace(TAIL,'')]);
  const i=ans.findIndex(a=>all.some(s=>hit(key(a),s)));if(i>=0)return{ok:true,same:key(ans[i])===key(ans[0]),best:ans[i]};
  let best=ans[0],low=Infinity;if(all.length)for(const a of ans){const d=Math.min(...all.map(s=>distance(key(a).split(' '),s.split(' '))));if(d<low){low=d;best=a}}
  return{ok:false,same:false,best}}
function distance(a,b){let p=b.map((x,j)=>j+1);p.unshift(0);for(let i=1;i<=a.length;i++){const r=[i];for(let j=1;j<=b.length;j++)r[j]=Math.min(p[j]+1,r[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=r}return p[b.length]}

/* ---------- numbers ---------- */
const MONTHS='january february march april may june july august september october november december'.split(' '),ORD={one:'first',two:'second',three:'third',five:'fifth',eight:'eighth',nine:'ninth',twelve:'twelfth'};
const ordinal=n=>words(n).replace(/\w+$/,w=>ORD[w]||(w.endsWith('y')?w.slice(0,-1)+'ieth':w+'th')),CARD={};for(let n=1;n<=31;n++)CARD[ordinal(n).split(' ').pop()]=words(n).split(' ').pop();
const digits=s=>[...String(s)].map(d=>d==='0'?'oh':ONES[d]).join(' '),two=n=>n===0?'hundred':n<10?'oh '+ONES[n]:words(n),pick=(l,rnd)=>l[Math.floor(rnd()*l.length)],int=(a,b,rnd)=>a+Math.floor(rnd()*(b-a+1));
const UNITS={kilometer:['km','kilometers'],person:['people','people'],kilogram:['kg','kilograms'],'square meter':['m²','square meters'],ton:['tons','tons']};
/* 1205 as a room or a year is read in pairs: "twelve oh five". */
const pairs=n=>n<100||n%1000===0?words(n):(n<1000?ONES[Math.floor(n/100)]:words(Math.floor(n/100)))+' '+two(n%100);
function amounts(n){   // 3500, 1500000: every usual way to say it
  const l=[words(n)];if(n>=1100&&n<10000&&n%1000>=100)l.push(words(Math.floor(n/100))+' hundred'+(n%100?' '+words(n%100):''));
  for(const [v,w] of [[1e9,'billion'],[1e6,'million'],[1000,'thousand']])if(n>=v){const d=n/v;if(n%v&&Number.isInteger(n/(v/100)))l.push(`${words(Math.floor(d))} point ${digits(String(d).split('.')[1])} ${w}`);break}
  if(n===5e5)l.push('half a million');return l}
/* Each kind: gen a value, show it, say it (every right way, the model first), and read what was typed after listening. */
const KINDS={
  price:{name:'Giá tiền',rule:'Đọc số đô rồi số xu: forty-seven fifty, hoặc forty-seven dollars and fifty cents.',
    gen(r){const k=r();if(k<0.6){const c=pick([5,15,25,30,40,50,60,75,80,90,95,99],r);return{c:int(1,r()<0.8?99:480,r)*100+c}}return{c:100*(k<0.85?int(2,999,r):int(10,99,r)*100+pick([0,50,99,int(1,99,r)],r))}},
    show({c}){return'$'+(c%100?(c/100).toFixed(2):(c/100).toLocaleString('en-US'))},
    say({c}){const d=Math.floor(c/100),x=c%100,D=words(d)+(d===1?' dollar':' dollars');if(x){const X=words(x)+(x===1?' cent':' cents'),short=d<100?words(d):null,l=[];
        if(short)l.push(`${short} ${two(x)}`);l.push(`${D} and ${X}`,`${D} ${words(x)}`);if(d>=100)l.push(`${words(d)} ${two(x)}`,`${pairs(d)} ${two(x)}`,`${pairs(d)} dollars ${X}`,`${pairs(d)} dollars ${words(x)}`);return l}
      const l=amounts(d).map(w=>w+(d===1?' dollar':' dollars'));if(d===1)l.push('a dollar');if(d>100&&d%100)l.push(pairs(d),pairs(d)+' dollars');l.push(...amounts(d));return l},
    aloud(v,r){const l=this.say(v);return v.c%100&&v.c<1e4&&r()<0.5?l[1]:l[0]},   // a short price such as "twelve fifty" is heard in shops
    typed(v,t,heard){const n=readNumber(t);if(n==null)return null;const c=Math.round(n*100);return c===v.c||v.c%100>0&&!/dollar/.test(heard||'')&&c===v.c*100}},
  time:{name:'Giờ',rule:'Đọc giờ rồi phút: seven thirty. Phút dưới 10 thêm oh: seven oh five. Kém 15 là a quarter to.',
    gen:r=>({h:int(1,12,r),m:r()<0.7?5*int(0,11,r):int(1,59,r)}),show:({h,m})=>`${h}:${String(m).padStart(2,'0')}`,
    say({h,m}){const H=words(h),N=words(h%12+1),l=m?[`${H} ${two(m)}`]:[`${H} o'clock`,H];if(!m&&h===12)l.push('noon','midnight','midday');
      if(m&&m<=30)l.push(...['past','after'].map(p=>`${words(m)} ${p} ${H}`));if(m>30)l.push(...['to','till','of','before'].map(p=>`${words(60-m)} ${p} ${N}`));
      if(m===15)l.push(`a quarter past ${H}`,`a quarter after ${H}`);if(m===30)l.push(`half past ${H}`);if(m===45)l.push(...['to','till','of'].map(p=>`a quarter ${p} ${N}`));return l},
    aloud({h,m},r){const l=this.say({h,m});return r()<0.5?l[0]:m===30?l.at(-1):m===15?`a quarter past ${words(h)}`:m===45?`a quarter to ${words(h%12+1)}`:m%5||!m?l[0]:l[1]},
    typed({h,m},t){const x=/^(\d{1,2})(?:\s*(?:[:.,hg]|giờ|\s)\s*(\d{1,2})?)?$/.exec(t.replace(/\s*(a\.?m\.?|p\.?m\.?|phút|o'?clock)$/i,'').trim())||/^(\d{1,2})(\d\d)$/.exec(t.trim());return/\d/.test(t)?!!x&&(+x[1]===h||+x[1]===h%12+12||h===12&&+x[1]===0)&&+(x[2]||0)===m:null}},
  date:{name:'Ngày tháng',rule:'Ngày đọc bằng số thứ tự: March fourteenth, May first, June twenty-second.',
    gen(r){const m=int(1,12,r);return{m,d:int(1,[31,29,31,30,31,30,31,31,30,31,30,31][m-1],r)}},show:({m,d})=>`${d} tháng ${m}`,
    say:({m,d})=>{const M=cap(MONTHS[m-1]),D=ordinal(d);return[`${M} ${D}`,`${M} the ${D}`,`the ${D} of ${M}`,`${D} ${M}`]},
    aloud(v,r){return this.say(v)[r()<0.8?0:2]},
    typed({m,d},t){if(!/\d/.test(t))return null;const s=t.toLowerCase(),vi=/tháng\s*(\d+)\D+(\d+)/.exec(s);if(vi)return+vi[1]===m&&+vi[2]===d;const n=(s.match(/\d+/g)||[]).map(Number),w=(s.match(/[a-z]{3,}/g)||[]).map(x=>MONTHS.findIndex(y=>y.startsWith(x))+1).find(x=>x);
      return w?n.length===1&&n[0]===d&&w===m:n.length===2&&(n[0]===d&&n[1]===m||n[0]===m&&n[1]===d&&!/th/.test(s))}},
  phone:{name:'Số điện thoại',rule:'Đọc từng chữ số, số 0 là oh hoặc zero, nghỉ ngắn giữa các nhóm.',
    gen:r=>({p:`${int(2,9,r)}${int(0,9,r)}${int(0,9,r)}555${String(int(0,9999,r)).padStart(4,'0')}`}),show:({p})=>`${p.slice(0,3)}-${p.slice(3,6)}-${p.slice(6)}`,
    say:({p})=>[[p.slice(0,3),p.slice(3,6),p.slice(6)].map(digits).join(', ')],aloud(v){return this.say(v)[0]},typed:({p},t)=>/\d/.test(t)?t.replace(/\D/g,'')===p:null},
  year:{name:'Năm',rule:'Năm đọc theo từng cặp: nineteen ninety-eight, twenty twenty-six. Từ 2000 đến 2009: two thousand five.',
    gen:r=>({y:r()<0.45?int(1900,1999,r):int(2000,2039,r)}),show:({y})=>'năm '+y,
    say({y}){if(y===2000)return['two thousand'];if(y<2000)return[pairs(y),...(y%100&&y%100<10?[`nineteen hundred ${words(y%100)}`]:[])];const l=[pairs(y),words(y)];return y<2010?l.reverse():l},
    aloud(v,r){const l=this.say(v);return v.y>=2010&&r()<0.25?l[1]:l[0]},typed:({y},t)=>/\d/.test(t)?t.replace(/\D/g,'')===String(y):null},
  room:{name:'Số phòng, chuyến bay',rule:'Đọc theo cặp hoặc từng số: 1205 là twelve oh five, 482 là four eighty-two.',
    gen(r){const w=pick(['Room','Flight'],r);return{w,n:w==='Room'?(r()<0.6?int(1,9,r)*100+int(1,40,r):int(10,30,r)*100+int(1,40,r)):int(100,2999,r)}},show:({w,n})=>`${w} ${n}`,
    say:({w,n})=>[...new Set([pairs(n),digits(n),...(n<1000||n%1000===0?[words(n)]:amounts(n).slice(0,2))])].map(x=>`${w} ${x}`),
    aloud(v,r){const l=this.say(v);return r()<0.7?l[0]:l[1]},typed:({n},t)=>/\d/.test(t)?t.replace(/\D/g,'')===String(n):null},
  big:{name:'Số lớn và đơn vị',rule:'Dấu phẩy đầu tiên từ phải sang là thousand, dấu thứ hai là million, dấu thứ ba là billion.',
    gen(r){const u=pick(Object.keys(UNITS),r),k=r();const n=k<0.15?int(11,99,r)*10:k<0.35?int(11,99,r)*100:k<0.6?int(2,999,r)*1000:k<0.75?int(1000,99999,r):k<0.92?int(11,999,r)*1e5:int(1,99,r)*1e8;return{n,u}},
    show:({n,u})=>`${n.toLocaleString('en-US')} ${UNITS[u][0]}`,say:({n,u})=>[...amounts(n).map(w=>`${w} ${UNITS[u][1]}`),...amounts(n)],
    aloud({n,u},r){const l=amounts(n);return`${n>=1e6?l.at(-1):l[0]} ${UNITS[u][1]}`},typed:({n},t)=>{const x=readNumber(t);return x==null?null:Math.abs(x-n)<0.001}}};
/* A typed amount: "1,500,000", "1.500.000", "1.5 million", "1,5 triệu", "$47.50", "47,50". null: no digits in it. */
function readNumber(t){
  const two=/(\d[\d.,]*)\s*(billion|tỷ|tỉ|million|triệu|tr|thousand|nghìn|ngàn|k)(?:(\d{1,3})(?![\d.,]|\s*(?:million|triệu|tr\b|thousand|nghìn|ngàn|k\b))|\s*(\d{1,3})\s*(million|triệu|tr|thousand|nghìn|ngàn|k)(?![a-zà-ỹ])|\s*(rưỡi))/i.exec(String(t));
  if(two){const [,a,u,glued,b,ub,half]=two,one=readNumber('1 '+u),x=readNumber(a+' '+u),y=glued?+('0.'+glued)*one:half?one/2:readNumber(b+' '+ub);if(y<one)return Math.round((x+y)*1000)/1000}   // "1tr5", "1 triệu 500 nghìn", "2 triệu rưỡi"
  const m=/(\d[\d.,\s]*)(million|triệu|tr\b|m\b(?!²)|thousand|nghìn|ngàn|k\b|billion|tỷ|tỉ|b\b)?/i.exec(String(t).replace(/[$€]/g,''));if(!m)return null;
  let s=m[1].replace(/\s/g,'').replace(/[.,]+$/,'');const seps=s.replace(/\d/g,''),u=(m[2]||'').toLowerCase(),mul=/^(million|triệu|tr|m)$/.test(u)?1e6:/^(thousand|nghìn|ngàn|k)$/.test(u)?1000:u?1e9:1;
  const at=Math.max(s.lastIndexOf('.'),s.lastIndexOf(',')),tail=at<0?'':s.slice(at+1),decimal=at>=0&&(new Set(seps).size>1&&seps.split(seps.at(-1)).length===2||seps.length===1&&(tail.length!==3||mul>1));
  s=decimal?s.slice(0,at).replace(/[.,]/g,'')+'.'+tail:s.replace(/[.,]/g,'');return Math.round(+s*mul*1000)/1000}

/* What recognition wrote -> every way it can be read aloud, in one spelling. "4750" may have been "forty seven fifty". */
const NSAME={to:'two',too:'two',till:'two',til:'two',before:'two',for:'four',fore:'four',won:'one',ate:'eight',zero:'oh',o:'oh',owe:'oh',after:'past',buck:'dollar',bucks:'dollar',dollars:'dollar',usd:'dollar',cents:'cent',fourty:'forty',ninty:'ninety',
  kilometers:'kilometer',kilometre:'kilometer',kilometres:'kilometer',km:'kilometer',kms:'kilometer',people:'person',persons:'person',kilograms:'kilogram',kilo:'kilogram',kilos:'kilogram',kg:'kilogram',kgs:'kilogram',meters:'meter',metre:'meter',metres:'meter',tons:'ton',tonne:'ton',tonnes:'ton',
  hundreds:'hundred',thousands:'thousand',millions:'million',billions:'billion',rooms:'room',flights:'flight'};
const SKIP=new Set('um uh umm uhm er erm ah hm hmm the and please ok okay so well yes its it is thats that at on in about minute minutes am pm morning afternoon evening night tonight year number i think'.split(' ')),SCALE=/^(hundred|thousand|million|billion)$/;
const numKey=l=>{const out=[];for(let i=0;i<l.length;i++){let w=l[i];if(w==='a'||w==='an'){if(SCALE.test(l[i+1])||/^(dollar|buck)$/.test(l[i+1]))w='one';else continue}if(SKIP.has(w))continue;out.push(Object.hasOwn(NSAME,w)?NSAME[w]:w)}return out.join(' ')};
const lead0=s=>s.length>1&&s[0]==='0';
/* One token -> the word lists it can stand for. */
function token(t,date){
  let m;if(m=/^\$?(\d+)[.:](\d\d)$/.exec(t)){const [,a,b]=m,A=words(+a),B=+b?two(+b):'';const l=[squeeze(A+' '+B)];if(t[0]==='$')l.unshift(A+' dollars'+(+b?` ${words(+b)} cents`:''));else if(t.includes(':')){if(!+b)l.push(A+' oclock')}else l.push(`${A} point ${digits(b)}`);return l}
  if(m=/^\$?(\d+)\.(\d+)$/.exec(t))return[`${words(+m[1])} point ${digits(m[2])}`];
  if(m=/^(\d+)\/(\d+)$/.exec(t)){if(date){const M=(a,b)=>a>=1&&a<=12?[`${MONTHS[a-1]} ${words(b)}`]:[];return[...M(+m[1],+m[2]),...M(+m[2],+m[1])]}return t==='1/2'?['half']:t==='1/4'?['quarter']:[t]}
  if(m=/^(\d+)(?:st|nd|rd|th)$/.exec(t))return[words(+m[1])];
  if(m=/^(\$?)(\d+)$/.exec(t)){const s=m[2],n=+s,l=[];if(!lead0(s))l.push(words(n)+(m[1]?' dollars':''));if(s.length<=4&&!m[1])l.push(digits(s));if(s.length===3||s.length===4)l.push(squeeze((lead0(s)?digits(s.slice(0,-2)):words(+s.slice(0,-2)))+' '+two(+s.slice(-2))));return l}
  return[date&&Object.hasOwn(CARD,t)?CARD[t]:date?(MONTHS.find(x=>t.length>2&&x.startsWith(t))||t):t]}
function spoken(t,kind){
  const date=kind==='date';let s=String(t).slice(0,200).toLowerCase().replace(/½/g,' half ').replace(/¼/g,' quarter ').replace(/[’‘`´]/g,"'").replace(/\b([ap])\.\s?m\b\.?/g,'$1m').replace(/\bo' ?clock\b/g,'oclock')
    .replace(/(\d),(?=\d{3}(?!\d))/g,'$1').replace(/\$\s?(\d+(?:\.\d+)?)\s?(hundred|thousand|million|billion)\b/g,'$1 $2 dollars').replace(/\$\s+/g,'$').replace(/\bm²|\bm2\b|\bsq\.? ?m\b\.?|\bsqm\b/g,' square meter ').replace(/(\d)k\b/g,'$1 thousand').replace(/'/g,'')
    .replace(/\bof\b/g,kind==='time'?' to ':date?' ':' of ');
  const l=(s.match(/\$?\d+(?:[.:/]\d+)?(?:st|nd|rd|th)?|[a-z]+/g)||[]).slice(0,24).map(x=>token(x,date));
  let out=[''];for(const w of l){if(out.length*w.length>400)out=out.map(x=>x+' '+w[0]);else out=out.flatMap(x=>w.map(y=>x+' '+y))}
  return[...new Set(out.map(x=>numKey(squeeze(x).split(' '))))].filter(Boolean)}
/* All digits of a phone number, however they were grouped: "five five five", "555", "triple five", "fifty-five five". */
function phoneDigits(t){
  let out='',rep=1,ten=false;for(const x of String(t).slice(0,300).toLowerCase().replace(/[-,.()+]/g,' ').match(/\d+|[a-z]+/g)||[]){const w=Object.hasOwn(NSAME,x)?NSAME[x]:x;let d='';
    if(/^\d+$/.test(w))d=w;else if(w==='oh')d='0';else if(w==='double'){rep=2;continue}else if(w==='triple'){rep=3;continue}else if(w==='hundred'){out+='00';ten=false;continue}
    else{const n=ONES.indexOf(w),k=TENS.indexOf(w);if(n>=0){if(ten&&n<10){out=out.slice(0,-1)+n;ten=false;continue}d=String(n)}else if(k>1){out+=k+'0';ten=true;continue}else continue}
    out+=d.repeat(rep);rep=1;ten=false}
  return out}
const formKeys=(kind,v)=>new Set(KINDS[kind].say(v).flatMap(f=>{const l=[f];if(kind==='room')l.push(f.replace(/^\w+ /,''));return l.map(x=>numKey((kind==='time'?x.replace(/ of /,' to '):x).toLowerCase().replace(/ of /,' ').replace(/[-']/g,m=>m==='-'?' ':'').replace(/,/g,'').split(' ').map(w=>kind==='date'&&Object.hasOwn(CARD,w)?CARD[w]:w)))}));
/* Is what was said (or typed in words) this value? */
function sayOk(kind,v,said){
  if(kind==='phone')return phoneDigits(said)===v.p;
  const keys=formKeys(kind,v);return spoken(said,kind).some(s=>{for(const k of keys)if(hit(k,s))return true;return false})}
/* Heard, then typed: digits alone are read strictly, words like speech. */
const typeOk=(kind,v,t,heard)=>!!KINDS[kind].typed(v,String(t).trim(),heard)||/[a-z]{3}/i.test(t)&&sayOk(kind,v,t);
/* 15 said as 50 or the other way round: the usual Vietnamese slip. */
const teenSlip=(kind,v,said)=>[[/teen\b/,'ty'],[/ty\b/,'teen']].some(([a,b])=>spoken(said,kind).some(s=>s.split(' ').some((w,i,l)=>a.test(w)&&formKeys(kind,v).has(l.map((x,j)=>i===j?w.replace(a,b).replace('fourty','forty').replace('forteen','fourteen'):x).join(' ')))));
/* Twenty-one gets its hyphen on the screen. */
const spell=t=>t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety) (one|two|three|four|five|six|seven|eight|nine|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth)\b/g,'$1-$2');

/* ---------- rounds and saved values ---------- */
/* Skills for a round: due ones first (weakest first), then a few new ones, then the ones whose day comes first. The rest of the
   round repeats them, weak skills more often, and never the same one twice in a row when there is another. */
function plan(ids,items,day,size=10,rnd=Math.random){
  const has=id=>Object.hasOwn(items,id),box=id=>has(id)?items[id].box:0,due=ids.filter(id=>has(id)&&items[id].due<=day).sort((a,b)=>box(a)-box(b)||items[a].due-items[b].due).slice(0,size);
  const set=[...due,...ids.filter(id=>!has(id)).slice(0,Math.ceil((size-due.length)/2))],rest=ids.filter(id=>has(id)&&items[id].due>day).sort((a,b)=>box(a)-box(b)||items[a].due-items[b].due),want=Math.min(ids.length,Math.ceil(size/2));
  while(set.length<want&&rest.length)set.push(rest.shift());if(!set.length)return[];
  const n=new Map(set.map(id=>[id,1]));for(let k=set.length;k<size;k++){let best=null,top=-1;for(const id of set){const w=1/(1+box(id))/n.get(id);if(w>top+1e-9){top=w;best=id}}n.set(best,n.get(best)+1)}
  const out=[];while(out.length<size){const l=[...n].filter(([,c])=>c>0),o=l.filter(([id])=>id!==out.at(-1)),p=o.length?o:l,most=Math.max(...p.map(x=>x[1])),c=pick(p.filter(x=>x[1]===most),rnd)[0];out.push(c);n.set(c,n.get(c)-1)}
  return out}
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),num=x=>typeof x==='number'&&isFinite(x);
const IDS={pat:SKILLS.map(s=>s.id),say:Object.keys(KINDS).map(k=>'say:'+k),hear:Object.keys(KINDS).map(k=>'hear:'+k)},KNOWN=new Set(Object.values(IDS).flat());
function readSaved(v){const items={},p=obj(v)&&obj(v.pick)?v.pick:{};if(obj(v)&&obj(v.items))for(const [k,x] of Object.entries(v.items))if(KNOWN.has(k)&&obj(x)&&num(x.box)&&num(x.due))items[k]={box:Math.min(6,Math.max(0,Math.round(x.box))),due:x.due,n:num(x.n)?Math.max(0,Math.floor(x.n)):0};
  return{items,runs:(obj(v)&&Array.isArray(v.runs)?v.runs:[]).filter(x=>obj(x)&&num(x.at)&&/^(pat|say|hear)$/.test(x.kind)&&(x.react==null||num(x.react))).slice(-90),
    pick:{g:GROUPS.some(g=>g.id===p.g)?p.g:'',k:Object.hasOwn(KINDS,p.k)?p.k:'',dir:p.dir==='hear'?'hear':'say'}}}

const P={BANK,GROUPS,SKILLS,KINDS,UNITS,IDS,after,words,ordinal,digits,readings,judge,expand,spoken,phoneDigits,sayOk,typeOk,teenSlip,spell,readNumber,plan,readSaved};
if(typeof window!=='undefined')window.PatternLogic=P;else module.exports=P;
}

if(typeof window!=='undefined'){
const {$,esc,LS}=window.Studio,X=window.Talk,{T,s1,say}=X,{GROUPS,SKILLS,KINDS,IDS,after,judge,sayOk,typeOk,teenSlip,spell,plan,readSaved}=window.PatternLogic,{readTime,think,firstThink,back,nextTarget}=window.BurstLogic;
const KEY='studio:talkpattern',el=$('tPattern'),LEVELS=['','Cơ bản','Vừa','Khó hơn'],DIR={say:'Nhìn số rồi nói',hear:'Nghe số rồi gõ'};
const today=()=>{const d=new Date();return Math.floor((d-d.getTimezoneOffset()*6e4)/864e5)},saved=()=>readSaved(LS.get(KEY,null)),store=v=>LS.set(KEY,v),skill=id=>SKILLS.find(s=>s.id===id);
const dueOf=ids=>{const {items}=saved(),t=today();return ids.filter(id=>Object.hasOwn(items,id)&&items[id].due<=t)},dueIn=ids=>dueOf(ids).length;
const btn=([t,a,c])=>`<button class="btn${c?' '+c:''}" data-u="${a}">${t}</button>`,pane=(title,html,btns)=>{el.innerHTML=`<h2>${title}</h2>${html}<div class="row">${btns.map(btn).join('')}</div>`;X.show('tPattern')};
const PAT='Đổi câu',NUM='Số và giờ',title=()=>R.kind==='pat'?PAT:NUM,slotName=id=>{const s=skill(id);if(s)return`${GROUPS.find(g=>g.id===s.g).name} (${s.cue})`;const [d,k]=id.split(':');return`${KINDS[k].name}: ${DIR[d].toLowerCase()}`};
let R=null,typing=false;   // R: the running round {kind, ids, queue, c, log, think, quiet, note, live}

/* ---------- choosing ---------- */
function home(){X.stop();R=null;const p=dueIn(IDS.pat),n=dueIn([...IDS.say,...IDS.hear]),due=x=>x?` · ${x} mục đến hạn ôn`:'';
  pane('Đổi câu và số',`<div class="tsc"><button class="card" data-u="pat"><b>🔁 ${PAT}</b><span>Nghe một câu, thấy yêu cầu như “hỏi lại” hay “hôm qua”, nói ngay câu đã đổi${due(p)}</span></button><button class="card" data-u="num"><b>🔢 ${NUM}</b><span>Giá tiền, giờ, ngày, số điện thoại, số lớn: nhìn rồi nói, hoặc nghe rồi gõ${due(n)}</span></button></div>`,[['Quay lại','out']])}
const chip=(key,val,text,on,n)=>`<button class="btn${on?' on':''}" data-${key}="${val}" aria-pressed="${on}">${text}${n?` (${n})`:''}</button>`;
const setPick=x=>{const v=saved();Object.assign(v.pick,x);store(v)};
function setupPat(focus){
  X.stop();const v=saved(),g=GROUPS.find(x=>x.id===v.pick.g),ids=g?g.skills.map(s=>s.id):IDS.pat;R={kind:'pat',ids,live:false};
  const lv=[1,2,3].map(l=>`<div class="tcats pt-l"><span class="hint">${LEVELS[l]}</span>${GROUPS.filter(x=>x.level===l).map(x=>chip('g',x.id,esc(x.name),g===x,dueIn(x.skills.map(s=>s.id)))).join('')}</div>`).join('');
  pane(PAT,`<p>Nghe một câu tiếng Anh, sau đó màn hình hiện yêu cầu, bạn nói ngay câu đã đổi. Nghĩ càng ít càng tốt.</p><div class="tcats">${chip('g','','Máy chọn: mẫu đến hạn và mẫu yếu trước',!g,0)}</div>${lv}
   ${g?`<ul class="pt-r">${g.skills.map(s=>{const x=s.list[0];return`<li>${esc(s.rule)}<br><span lang="en">${esc(x.base)}</span> <span class="hint">${esc(x.cue)}</span> → <b lang="en">${esc(x.ans[0])}</b></li>`}).join('')}</ul>`:''}
   ${typeBox()}${X.chart(v.runs.filter(x=>x.kind==='pat'),'Thời gian nghĩ')}`,[['Bắt đầu <kbd>Space</kbd>','go','hot'],['Quay lại','home']]);refocus(focus)}
function setupNum(focus){
  X.stop();const v=saved(),{k,dir}=v.pick;R={kind:dir,ids:k?[`${dir}:${k}`]:IDS[dir],live:false};
  pane(NUM,`<p>${dir==='say'?'Màn hình hiện một con số, bạn đọc ngay bằng tiếng Anh.':'Máy đọc một con số, bạn gõ lại bằng chữ số. Được nghe lại bao nhiêu lần cũng được.'}</p>
   <div class="tcats">${Object.keys(DIR).map(d=>chip('d',d,DIR[d],d===dir,dueIn(IDS[d]))).join('')}</div><div class="tcats">${chip('k','','Trộn các loại',!k,0)}${Object.keys(KINDS).map(x=>chip('k',x,KINDS[x].name,x===k,dueIn([`${dir}:${x}`]))).join('')}</div>
   ${k?`<p class="hint">${esc(KINDS[k].rule)}</p>`:''}${dir==='say'?typeBox():''}${dir==='say'?X.chart(v.runs.filter(x=>x.kind==='say'),'Thời gian nghĩ'):''}`,[['Bắt đầu <kbd>Space</kbd>','go','hot'],['Quay lại','home']]);refocus(focus)}
const typeBox=()=>`<label class="bq-t"><input type="checkbox" id="ptType"${typing?' checked':''}> Gõ thay vì nói</label>`;
const refocus=a=>{const b=a&&el.querySelector(a);if(b)b.focus({preventScroll:true})},setup=f=>R.kind==='pat'?setupPat(f):setupNum(f);

/* ---------- a round ---------- */
function cards(ids){
  const {items}=saved(),used={},seen=new Set();return plan(ids,items,today()).map(id=>{const s=skill(id),n=used[id]=(used[id]||0)+1;
    if(s){const x=s.list[((items[id]||{n:0}).n+n-1)%s.list.length];return{id,key:id+'|'+x.base+'|'+x.cue,...x,rule:s.rule}}
    const [dir,k]=id.split(':'),K=KINDS[k];let v,key;for(let i=0;i<20;i++){v=K.gen(Math.random);key=id+'|'+K.show(v);if(!seen.has(key))break}seen.add(key);
    const voice=K.aloud(v,Math.random);return{id,key,dir,k,v,voice,show:K.show(v),model:spell(dir==='hear'?voice:K.say(v)[0]),rule:K.rule,note:K.name}})}
async function go(){
  X.unlock();X.stop();const r=R={...R,end:0,drawn:false},k=T.tok,b=$('ptType'),runs=saved().runs.filter(x=>x.kind===r.kind&&x.react!=null);if(b)typing=b.checked;
  Object.assign(r,{queue:cards(r.ids),log:new Map(),think:firstThink(runs.map(x=>x.react)),quiet:0,note:'',live:true,c:null});r.all=new Set(r.queue.map(c=>c.key)).size;
  if(!typing&&r.kind!=='hear'){pane(title(),'<div class="tst" role="status">Cho phép micro nếu trình duyệt hỏi…</div>',[['Dừng','setup']]);const ok=await X.mic();if(k!==T.tok)return;
    if(!ok){typing=true;r.note='Không dùng được micro nên bài này chuyển sang gõ.'}}
  next(true)}
const st=t=>{const e=$('ptSt');if(e)e.textContent=t},byKey=()=>typing||R.kind==='hear';
/* Draws the card. en: the right answer as HTML, or '' while it is asked. */
function view({en='',info='',btns=[],form=true}){
  const r=R,c=r.c;r.shown=en?performance.now():0;const left=new Set([c.key,...r.queue.map(x=>x.key)]).size,num=r.kind!=='pat',hear=r.kind==='hear',top=num?(hear&&!en?'🔊 …':c.show):c.base;
  el.innerHTML=`<div class="hd"><b>${num?DIR[r.kind]:PAT}</b><span>Còn ${left}/${r.all} ${num?'số':'câu'}</span></div>${r.note?`<p class="hint">${esc(r.note)}</p>`:''}
   <p class="line ${num?'pt-n':'pt-b'}" data-focus tabindex="-1"${num&&c.k!=='date'&&c.k!=='year'?' lang="en"':num?'':' lang="en"'}>${esc(top)}</p>${num?`<p class="hint pt-k">${esc(c.note)}</p>`:`<p class="pt-c" id="ptCue" aria-live="assertive">${en?esc(c.cue):'…'}</p>`}
   ${en?`<p class="tans bq-en" lang="en">${en}</p>`:''}${info?`<div class="bq-in">${info}</div>`:''}<div class="tbar" id="ptBar" aria-hidden="true" hidden><i></i></div><div class="tst" id="ptSt"${en?' role="status"':''}></div>
   <div class="row">${btns.map(btn).join('')}${form?`<form class="tin" id="ptForm"><input id="ptTxt" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${en?'Gõ lại…':hear?'Gõ số bạn nghe được…':num?'Gõ cách đọc bằng chữ…':byKey()?'Gõ câu đã đổi…':'Hoặc gõ câu đã đổi…'}" aria-label="Gõ câu trả lời"><button class="btn" type="submit">${en?'Tiếp':'Chấm'}</button></form>`:''}${typing&&!hear?btn(['🎙 Dùng micro','mic']):''}${btn(['Dừng','end'])}</div>`;
  r.note='';if(el.hidden)X.show('tPattern');
  if(form){const i=$('ptTxt'),hold=()=>{if(T.state==='listen'){X.stop();T.state='type';$('ptBar').hidden=true;st('Gõ xong bấm Enter, hoặc bấm Nói.');const b=el.querySelector('[data-u=press]');if(b){b.innerHTML='● Nói <kbd>Space</kbd>';b.className='btn pri'}}};i.onfocus=hold;i.oninput=()=>{if(i.value.trim())hold()};
    $('ptForm').onsubmit=e=>{e.preventDefault();const t=i.value.trim();if(en){X.stop();return next()}if(!t||!(r.asking&&(hear||/^(listen|type)$/.test(T.state))))return;
      if(r.kind==='say'&&/\d/.test(t))return st('Gõ cách đọc bằng chữ, ví dụ: seven thirty.');X.stop();answer(t,null,null,true)}}
  (byKey()&&form?$('ptTxt'):el.querySelector('.line')).focus({preventScroll:true})}
function next(first){X.stop();const r=R;if(!r.queue.length)return finish();r.c=r.queue.shift();if(first)X.show('tPattern');ask()}
const later=ms=>{T.state='next';const k=T.tok;setTimeout(()=>{if(k===T.tok)next()},ms)};
/* The microphone failed in the middle: go on by typing. */
const toType=m=>{typing=true;T.state='';R.note=m;R.queue.unshift(R.c);next()};
/* Stops the voice and starts again with the same number. */
async function replay(){X.stop();const c=R.c,k=T.tok;T.state='speak';st('🔊 Nghe…');await X.speak(c.voice,X.level().rate);if(k!==T.tok)return;T.state='type';st('Gõ bằng chữ số rồi bấm Enter.')}

const NOW=['■ Nói xong <kbd>Space</kbd>','press','rec'],nowTalk=()=>{const b=el.querySelector('[data-u=press]');if(b){b.innerHTML=NOW[0];b.className='btn rec'}};
async function ask(){
  const r=R,c=r.c,mic=!byKey();r.asking=true;c.target=Math.round((r.kind==='pat'?readTime(c.cue):0.5)*10+r.think*10)/10;
  view({btns:[...(r.kind==='hear'?[['🔊 Nghe lại','replay']]:mic?[r.kind==='pat'?['Ngắt lời <kbd>Space</kbd>','press']:NOW]:[]),['Xem đáp án','skip']]});
  if(r.kind==='hear')return replay();
  if(r.kind==='pat'){const k=T.tok;T.state='speak';st('🔊 Nghe câu gốc…');await X.speak(c.base,X.level().rate);if(k!==T.tok)return;$('ptCue').textContent=c.cue}
  if(!mic||$('ptTxt').value.trim()){T.state='type';if(mic){const b=el.querySelector('[data-u=press]');b.innerHTML='● Nói <kbd>Space</kbd>';b.className='btn pri'}st(r.kind==='pat'?'Gõ câu đã đổi.':'Gõ cách đọc bằng chữ, ví dụ: seven thirty.');return}
  listen()}
/* The microphone opens the moment the cue appears. again: sound was heard but no words came. */
function listen(again,note='Chưa nghe ra chữ nào. Nói lại nhé.'){
  const r=R,g=r.c.target,from=again?0:performance.now(),bar=$('ptBar');let sound=false;T.state='listen';nowTalk();st(again?note:'🎙 …');
  X.hear(from,{live(x,ms,loud,left){const w=ms/1000;sound=sound||loud;if(!X.ending(bar,left)){bar.hidden=again||!!x||loud;if(!bar.hidden){bar.firstElementChild.style.width=Math.min(100,w/g*100)+'%';bar.classList.toggle('late',w>g)}}
      if(x||loud||!again)st(x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':`🎙 Nói đi! ${s1(w)} / ${s1(g)}`);if(!x&&w>g+(loud?14:6)&&T.hear)T.hear.finish()},
    closing(){T.state='wait';bar.hidden=true},fail:toType,
    done(said,react,fl){if(!said&&sound&&!again)return listen(true);if(!said&&!sound&&++r.quiet>=2)return rest();if(said)r.quiet=0;answer(said,react,fl)}})}

function answer(said,react,fl,typed){
  const r=R,c=r.c;r.asking=false;c.said=said;c.react=react;c.typed=!!typed;c.stuck=c.k!=='phone'&&!!fl&&fl.pauses.length>0;
  const card=r.kind==='pat'&&said&&!judge([c.base],said).ok?{kind:'pat',base:c.base,cue:c.cue,rule:c.rule,ans:c.ans}:null;   // the unchanged sentence is not an answer
  const j=r.kind==='pat'?judge(c.ans,said):{ok:!!said&&(r.kind==='hear'?typeOk(c.k,c.v,said,c.voice):sayOk(c.k,c.v,said)),same:true,best:c.model};c.best=j.best;if(card&&!j.ok&&X.second.knows(card,said))j.ok=true;
  c.undo={item:saved().items[c.id]||null,log:r.log.get(c.key)};if(j.ok)return right(j.same);wrong();if(card)X.second(card,said).then(yes=>{if(yes)also(r,c)})}
const grade=c=>c.react!=null&&c.react>c.target||c.stuck?'slow':c.react==null?'untimed':'fast',thought=(c,r=R)=>r.kind==='pat'?think(c.react,c.cue):c.react==null?null:Math.max(0.1,Math.round((c.react-0.5)*100)/100);
function put(id,item){const v=saved();if(item)v.items[id]=item;else delete v.items[id];store(v)}
/* Saves one answer at once, so leaving in the middle loses nothing. */
function record(res,r=R,c=r.c){
  const day=today(),old=r.log.get(c.key),was=saved().items[c.id]||{box:0,due:day,n:0},l=old?{...old}:{c,first:res,said:c.said,typed:c.typed,react:c.react,target:c.target,think:thought(c,r),asked:0,missed:false};
  if(!c.keep)put(c.id,{...after(was,res,l.missed,day),n:was.n+(old?0:1)});c.put=l;c.item=JSON.stringify(saved().items[c.id]);l.asked++;l.last=res;if(res==='wrong')l.missed=true;r.log.set(c.key,l);
  if(!old){if(res!=='wrong'&&c.react!=null)r.think=nextTarget(r.think,thought(c,r));else if(!c.said)r.think=nextTarget(r.think,Infinity)}   // only the first answer shows the reflex
  if(res==='wrong'?l.asked<3:res==='slow'&&!old)r.queue=back(r.queue,c.again={...c,undo:null,again:null,keep:false})}
const model=c=>R.kind==='pat'?c.ans[0]:c.model,voiceOf=c=>R.kind==='pat'?c.best||c.ans[0]:c.dir==='hear'?c.voice:c.model;
async function right(same,mine){
  const r=R,c=r.c,res=grade(c);record(res);const tm=c.react!=null?`${s1(c.react)} / ${s1(c.target)}`:'';
  view({en:esc(model(c)),info:same||mine?'':'<p class="hint">Cách nói của bạn cũng đúng. Đây là câu mẫu.</p>',btns:[['Tiếp <kbd>Space</kbd>','press','pri']],form:false});
  st(res==='slow'?`Đúng nhưng chậm${tm?': '+tm:''}${c.stuck?', ngừng lâu giữa câu':''}.${r.queue.some(x=>x.key===c.key)?' Lát nữa hỏi lại.':''}`:`✓ ${mine?'Đã tính là đúng':'Đúng'}${tm?': '+tm:''}.`);
  if(r.kind==='hear')return later(1300);T.state='speak';const k=T.tok;await X.speak(model(c),X.level().rate);if(k===T.tok)later(700)}
function wrong(){
  const r=R,c=r.c;c.best=c.best||model(c);record('wrong');const pat=r.kind==='pat',slip=!pat&&c.said&&teenSlip(c.k,c.v,c.said);
  view({en:pat&&c.said?X.mark(c.best,c.said):esc(pat?c.best:c.model),info:`<p class="hint">${c.said?`Chưa đúng. ${c.typed?'Bạn gõ':'Máy nghe'}: <span lang="en">${esc(c.said)}</span>`:'Chưa có câu trả lời.'}</p><p>${esc(slip?'Đuôi -teen (13 đến 19) đọc dài và thường nhấn vào teen; đuôi -ty (30, 40…) đọc ngắn và nhấn vào phần đầu.':c.rule)}</p>`,
    btns:[...(byKey()?[]:[['Tiếp <kbd>Space</kbd>','press','pri']]),...(r.kind==='hear'?[['🔊 Nghe lại','again']]:c.said?[[c.typed?'Tính là đúng':'Máy nghe nhầm, tôi nói đúng','mine']]:[])],form:byKey()});
  follow()}
/* Says the right answer, then the learner says it too. Nothing is graded here. */
async function follow(){
  const c=R.c,k=T.tok;T.state='speak';st('🔊 Nghe…');const end=await X.speak(voiceOf(c),X.level().rate);if(k!==T.tok)return;
  if(byKey()){T.state='next';st('Gõ lại rồi bấm Enter, hoặc để trống và bấm Tiếp.');return}
  T.state='listen';const bar=$('ptBar');
  X.hear(end,{live(x,ms,loud,left){if(!X.ending(bar,left))bar.hidden=true;st(x?'🎙 '+x:loud?'🎙 Đang nghe bạn nói…':'🎙 Nói theo đi!');if(!x&&ms>(loud?14000:7000)&&T.hear)T.hear.finish()},
    closing(){T.state='wait';bar.hidden=true},fail(m){typing=true;T.state='next';st(m)},
    done(x){if(x)R.quiet=0;const ok=!!x&&(R.kind==='pat'?judge(c.ans,x).ok:sayOk(c.k,c.v,x));st(ok?'✓ Đúng rồi.':x?`Máy nghe: “${x}”.${c.said&&!c.undo?'':' Lát nữa thử lại.'}`:'Chưa nghe ra chữ nào.');later(1500)}})}
/* As in talk-burst.js. The day belongs to the pattern, so another sentence of the same pattern may have changed it since. */
function takeBack(r,c){const u=c.undo;if(!u||!c.said||r.log.get(c.key)!==c.put)return false;c.undo=null;r.queue=r.queue.filter(x=>x!==c.again);if(u.log)r.log.set(c.key,u.log);else r.log.delete(c.key);
  c.keep=JSON.stringify(saved().items[c.id])!==c.item;if(!c.keep)put(c.id,u.item);return true}
/* Recognition was wrong: count the answer as right, with the time that was measured. */
function mine(){if(takeBack(R,R.c)){X.stop();right(true,true)}}
/* The list refused the answer, but it is right too (talk-second.js): the miss is taken back wherever the round is by now, and the card changes only when it is still the one on the screen. */
function also(r,c){
  if(!takeBack(r,c))return;const res=grade(c);record(res,r,c);if(r.end)return total(r);if(R!==r||r.c!==c||!r.live||!r.shown||el.hidden)return;
  X.second.show(el,c.best,c.said,res==='slow'&&c.react!=null?` Nhưng chậm: ${s1(c.react)} / ${s1(c.target)}.`:'')}
/* Nobody answered twice: do not keep listening to an empty room. */
function rest(){X.stop();R.queue.unshift(R.c);R.live=false;pane(title(),'<p>Đang tạm dừng vì không nghe thấy bạn nói.</p>',[['Tiếp tục','resume','hot'],['Kết thúc','end']])}

/* ---------- end of the round ---------- */
function finish(){
  X.stop();const r=R;r.live=false;r.asking=false;if(!r.log.size)return setup();
  r.end=Date.now();r.prev=saved().runs.findLast(x=>x.kind===r.kind&&x.react!=null);total(r)}
/* As in talk-burst.js: once more when a second opinion comes after the end. */
function total(r){
  const A=[...r.log.values()],old=r.prev,again=r.drawn;r.drawn=true;
  const ms=A.filter(a=>a.first!=='wrong'&&a.think!=null).map(a=>a.think),avg=ms.length?ms.reduce((a,b)=>a+b,0)/ms.length:null,n=k=>A.filter(a=>a.first===k).length,ok=A.length-n('wrong'),v=saved(),mineRuns=()=>v.runs.filter(x=>x.kind===r.kind),num=r.kind!=='pat',hear=r.kind==='hear',i=v.runs.findIndex(x=>x.at===r.end);if(again&&i<0)return;
  const run={at:r.end,kind:r.kind,react:avg==null?null:Math.round(avg*100)/100,n:A.length,ok,slow:n('slow')};v.runs=(again?v.runs.with(i,run):[...v.runs,run]).slice(-90);store(v);if(again&&(R!==r||r.live||el.hidden))return;const at=again&&el.contains(document.activeElement)&&document.activeElement.dataset.u;
  const todo=A.filter(a=>a.first==='wrong'||a.first==='slow').sort((a,b)=>(a.first==='wrong'?0:1)-(b.first==='wrong'?0:1)),weak=[...new Set(A.filter(a=>a.first==='wrong').map(a=>a.c.id))];
  const why=a=>a.first==='wrong'?(a.last==='wrong'?'Vẫn chưa đúng':'Sai lần đầu, sau đó đúng')+(a.said?`. ${a.typed?'Bạn gõ':'Máy nghe'}: <span lang="en">${esc(a.said)}</span>`:''):`Đúng nhưng chậm${a.react!=null?`: ${s1(a.react)} / ${s1(a.target)}`:''}`;
  pane(title(),`<div class="tsum"><div><b>${ok}/${A.length}</b>đúng ngay lần đầu</div>${hear?'':`<div><b>${n('slow')}</b>đúng nhưng chậm</div><div><b>${avg!=null?s1(avg):'–'}</b>nghĩ trung bình${avg!=null&&old?` (lần trước ${s1(old.react)})`:''}</div>`}</div>${hear?'':X.chart(mineRuns(),'Thời gian nghĩ')}
   ${todo.length?`<p class="tcap">Cần luyện thêm</p><ul class="tph">${todo.map(a=>{const c=a.c,m=num?c.model:c.ans[0];return`<li>${say(num&&hear?c.voice:m)}<span><b lang="en">${esc(num?`${c.show}: ${m}`:m)}</b><br><span class="hint">${num?'':`<span lang="en">${esc(c.base)}</span> ${esc(c.cue)}<br>`}${why(a)}</span></span></li>`}).join('')}</ul>`:'<p>Lượt này không có câu nào sai hay chậm.</p>'}
   ${weak.length?`<p class="hint">Mẫu còn yếu, sẽ gặp lại nhiều hơn: ${[...new Set(weak.map(x=>esc(slotName(x))))].join('; ')}.</p>`:''}<p class="hint">${hear?'Loại số gõ đúng quay lại sau 1, 3, rồi 7 ngày, loại sai quay lại ngay hôm nay.':'Mẫu nói đúng và nhanh quay lại sau 1, 3, 7, 16 ngày…, mẫu sai hoặc chậm quay lại sớm hơn, với câu khác.'}</p>`,[['Làm lượt nữa','go','hot'],['Chọn phần khác','setup'],['Quay lại','out']]);if(at)el.querySelector(`[data-u=${at}]`)?.focus({preventScroll:true})}

/* Tiếp: as in talk-burst.js */
function press(){if(R.shown){if(performance.now()-R.shown>500)next()}else if(T.state==='listen'){if(T.hear)T.hear.finish()}else if(T.state==='speak')X.hush()
  else if(T.state==='type'&&!byKey()&&R.asking){X.unlock();X.hush();listen(true,'🎙 Nói đi!')}}   // went to the text box and came back: not timed
X.pattern=home;
X.tools.push({id:'pattern',label:'🔁 Đổi câu và số',title:'Đổi câu theo yêu cầu, đọc nhanh số, giờ và giá tiền',open:home,count:()=>dueIn([...IDS.pat,...IDS.say,...IDS.hear])});
X.spaces.push(()=>{if(el.hidden||!R||!R.live)return false;press();return true});
el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||e.detail>1)return;const a=b.dataset.u,{g,k,d}=b.dataset;
  if($('ptType'))typing=$('ptType').checked;
  if(g!=null){setPick({g});return setupPat(`[data-g="${g}"]`)}if(k!=null){setPick({k});return setupNum(`[data-k="${k}"]`)}if(d){setPick({dir:d});return setupNum(`[data-d="${d}"]`)}
  if(a==='out')return X.pick();if(a==='home')return home();if(a==='pat')return setupPat();if(a==='num')return setupNum();if(!R)return;
  if(a==='go')go();else if(a==='setup')setup();else if(a==='press')press();else if(a==='end')finish();else if(a==='mine')mine();else if(a==='replay'){if(R.asking){replay();$('ptTxt').focus()}}
  else if(a==='again'){X.stop();follow();$('ptTxt').focus()}
  else if(a==='skip'){if(R.asking&&/^(speak|listen|type)$/.test(T.state)){X.stop();R.quiet=0;answer('',null)}}
  else if(a==='resume'){X.unlock();R.quiet=0;R.live=true;next(true)}
  else if(a==='mic'){X.unlock();typing=false;if(R.asking)R.queue.unshift(R.c);next()}});
}
