# Roman Urdu UI review

**Status: every row below is PENDING HUMAN REVIEW.** The Roman Urdu text was drafted by the developer and has not been checked by a native speaker.

How to use: read each row, write your note in the last column (leave it empty if the draft is fine), and change the text in `mindmate/frontend/src/i18n/locales/roman_ur.json` where needed. Placeholders such as `{{count}}` must stay exactly as written.

Crisis wording is not in this list. Crisis messages and helplines come from the backend and are written and checked by people.

Generated from `en.json`, `roman_ur.json` and `_review.roman_ur.json` (247 keys). Do not edit the table by hand; regenerate it when keys change.

## App

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `app.title` | MindMate | MindMate | |
| `app.tagline` | A space to reflect. | Sochne ke liye aik jagah. | |

## Form fields

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `field.counter` | {{count}} of {{max}} characters | {{max}} mein se {{count}} huroof | |

## Crisis banner

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `crisis.label` | Support message | Madad ka paigham | |
| `crisis.openHelp` | Open Help now | Abhi madad kholein | |

## Navigation

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `nav.chat` | Chat | Baat cheet | |
| `nav.mood` | Mood | Mood | |
| `nav.dashboard` | Dashboard | Dashboard | |
| `nav.memory` | What I remember | Meri yaaddasht | |
| `nav.settings` | Settings | Settings | |
| `nav.talk` | Talk | Baat karein | |
| `nav.checkIn` | Check-in | Check-in | |
| `nav.patterns` | Patterns | Rujhanat | |
| `nav.trends` | Trends | Trends | |

## Shell

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `shell.skip` | Skip to content | Content par jayein | |
| `shell.helpNow` | Help now | Abhi madad | |
| `shell.settings` | Settings | Settings | |
| `shell.navLabel` | Main | Main menu | |
| `shell.devNotice` | Developer mode: no sign-in, test data only. Not for real use. | Developer mode: sign-in nahi, sirf test data. Asal istemal ke liye nahi. | |

## Sign in

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `auth.heading` | A quiet place to think things through | Sukoon se sochne ki aik jagah | |
| `auth.whatItIs` | MindMate is a companion for reflecting on your day: it listens, and it asks before it assumes. | MindMate aap ke din par sochne mein saath deta hai: ye sunta hai, aur andaza lagane se pehle poochta hai. | |
| `auth.rules.notClinical` | It is not a doctor or counsellor, and it never diagnoses. | Ye doctor ya counsellor nahi hai, aur kabhi diagnosis nahi karta. | |
| `auth.signInTitle` | Sign in | Sign in karein | |
| `auth.signUpTitle` | Create your account | Apna account banayein | |
| `auth.email` | Email | Email | |
| `auth.password` | Password | Password | |
| `auth.passwordHint` | At least 8 characters. | Kam az kam 8 huroof. | |
| `auth.signIn` | Sign in | Sign in | |
| `auth.signingIn` | Signing in… | Sign in ho raha hai… | |
| `auth.createAccount` | Create account | Account banayein | |
| `auth.creating` | Creating your account… | Account ban raha hai… | |
| `auth.switchToSignUp` | New here? Create an account | Naye hain? Account banayein | |
| `auth.switchToSignIn` | Already have an account? Sign in | Pehle se account hai? Sign in karein | |
| `auth.privacy` | Only your account can read what you write here. You can download or delete everything at any time. | Jo aap yahan likhte hain, wo sirf aap ka account parh sakta hai. Aap jab chahein sab kuch download ya delete kar sakte hain. | |
| `auth.errorSignIn` | We couldn't sign you in. Check your email and password, then try again. | Sign in nahi ho saka. Apna email aur password check karke dobara koshish karein. | |
| `auth.errorSignUp` | We couldn't create the account. Check your details, then try again. | Account nahi ban saka. Apni tafseelat check karke dobara koshish karein. | |
| `auth.confirmEmail` | Account created. If your email needs confirming, check your inbox, then sign in. | Account ban gaya. Agar email confirm karni ho to apna inbox dekhein, phir sign in karein. | |
| `auth.logout` | Log out | Log out | |
| `auth.loading` | Loading... | Load ho raha hai... | |
| `auth.devBanner` | Development mode: no login | Development mode: login nahi hai | |

## Consent

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `consent.title` | Before we begin | Shuru karne se pehle | |
| `consent.lead` | Here is what MindMate saves, why, and what it will never do. Take your time. | MindMate kya save karta hai, kyun, aur kya kabhi nahi karega, sab yahan likha hai. Aaram se parhein. | |
| `consent.rules.title` | What MindMate never does | MindMate kya kabhi nahi karta | |
| `consent.rules.noDiagnosis` | It never diagnoses you or puts a label on you. | Ye kabhi diagnosis nahi karta, na aap par koi label lagata hai. | |
| `consent.rules.noMedication` | It never gives medication or treatment advice. | Ye kabhi dawai ya treatment ka mashwara nahi deta. | |
| `consent.rules.noCause` | It never claims a cause you didn't mention yourself. | Ye kabhi koi aisi wajah nahi batata jo aap ne khud na kahi ho. | |
| `consent.rules.asks` | When it notices something, it asks you, and it accepts it when you say that's not right. | Jab ye kuch notice karta hai to aap se poochta hai, aur aap "ye theek nahi" kahein to maan leta hai. | |
| `consent.storedTitle` | What is saved | Kya save hota hai | |
| `consent.stored.messages` | Your messages and MindMate's replies, so a conversation can continue and your own words can be shown back to you. | Aap ke messages aur MindMate ke jawab, taake baat aage chal sake aur aap ke apne alfaaz aap ko dikhaye ja sakein. | |
| `consent.stored.moods` | Your check-ins (a score from 1 to 5 and any note), to show your trends. | Aap ke check-ins (1 se 5 tak score aur koi note), taake trends dikhaye ja sakein. | |
| `consent.stored.evidence` | Short notes about each message: which everyday topics came up and which feelings were detected. They hold no message text. | Har message ke baare mein chhote notes: kaun se aam topics aaye aur kaun se jazbaat nazar aaye. In mein message ka text shamil nahi hota. | |
| `consent.stored.traces` | A record of how each reply was chosen (the rule and version numbers), so any reply can be explained and checked. No message text is kept in it. | Har jawab kaise chuna gaya, us ka record (rule aur version numbers), taake har jawab samjhaya aur check kiya ja sake. Is mein message ka text shamil nahi hota. | |
| `consent.stored.memory` | Anything you ask MindMate to keep. You can edit or delete it. | Jo kuch aap MindMate ke paas rakhwayein. Aap use badal ya delete kar sakte hain. | |
| `consent.stored.choice` | This choice and its date. | Aap ka ye faisla aur us ki tareekh. | |
| `consent.aiTitle` | How replies are written | Jawab kaise likhe jaate hain | |
| `consent.ai` | To write a reply, MindMate sends your recent conversation to an AI service, with emails, phone numbers and links masked. Names are not masked, so you may want to leave out full names. | Jawab likhne ke liye MindMate aap ki haal ki guftagu aik AI service ko bhejta hai, emails, phone numbers aur links chhupa kar. Naam nahi chhupaye jaate, is liye aap poore naam na likhna chahein to behtar hai. | |
| `consent.aiCrisis` | If a message shows you may need urgent help, MindMate answers with a fixed, pre-written message, and nothing is sent to the AI. | Agar kisi message se lage ke aap ko fori madad chahiye, to MindMate pehle se likha hua aik muqarrar jawab deta hai, aur AI ko kuch nahi bheja jata. | |
| `consent.whoTitle` | Who can see it | Kaun dekh sakta hai | |
| `consent.who` | Only your account can read your data in MindMate. The database blocks every other account (this is called row level security). The project team can reach the database to keep it running. | MindMate mein aap ka data sirf aap ka account parh sakta hai. Database har doosre account ko rokta hai (ise row level security kehte hain). Project team database tak pohanch sakti hai taake ise chalta rakh sake. | |
| `consent.controlTitle` | You stay in control | Faisla aap ke haath mein | |
| `consent.control` | In Settings you can download all your data as a file, or delete your account and everything in it. | Settings mein aap apna sara data file ki soorat mein download kar sakte hain, ya apna account aur us ka sab kuch delete kar sakte hain. | |
| `consent.agree` | I agree | Main raazi hoon | |
| `consent.notNow` | Not now | Abhi nahi | |
| `consent.saving` | Saving your choice… | Aap ka faisla save ho raha hai… | |
| `consent.error` | We couldn't save your choice. Please try again. | Aap ka faisla save nahi ho saka. Dobara koshish karein. | |
| `consent.checking` | Checking your settings… | Aap ki settings check ho rahi hain… | |
| `consent.loadError` | We couldn't check your settings. | Aap ki settings check nahi ho sakin. | |
| `consent.declinedTitle` | That's okay | Koi baat nahi | |
| `consent.declinedBody` | MindMate needs to save your messages to work, so talking is paused for now. Nothing has been saved. Help now is always available, with or without agreeing. | MindMate ko kaam karne ke liye aap ke messages save karne hote hain, is liye abhi baat cheet ruki hui hai. Kuch save nahi hua. Abhi madad hamesha mojood hai, chahe aap raazi hon ya nahi. | |
| `consent.declinedHelp` | Help now | Abhi madad | |
| `consent.reviewAgain` | Read it again | Dobara parhein | |

## Chat

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `chat.title` | Talk with MindMate | MindMate se baat karein | |
| `chat.emptyTitle` | This is your space to think out loud. | Ye aap ki jagah hai, jahan aap ooncha soch sakte hain. | |
| `chat.offline` | You're offline. You can keep writing; sending works again once you're back online. | Aap offline hain. Aap likhte rahein; internet wapas aane par bhejna dobara chal jayega. | |
| `chat.canSendAgain` | You can send again now. | Ab aap dobara bhej sakte hain. | |
| `chat.placeholder` | Write a message… | Apna paigham likhein… | |
| `chat.send` | Send | Bhejein | |
| `chat.disclaimer` | Reflections are offered as questions, and you can always say they're wrong. | Baatein sawal ke taur par di jaati hain, aap kabhi bhi keh sakte hain ke wo ghalat hain. | |
| `chat.error` | I could not reach MindMate right now. Please try again in a moment. | Abhi MindMate se rabta nahi ho saka. Thori der baad dobara koshish karein. | |
| `chat.thinking` | MindMate is thinking… | MindMate soch raha hai… | |
| `chat.slow` | Still thinking. On a slow connection this can take up to a minute. | Abhi soch raha hai. Slow connection par aik minute tak lag sakta hai. | |
| `chat.retry` | Try again | Dobara koshish karein | |
| `chat.empty` | Start with anything on your mind: an idea, a question, something from your day. | Jo bhi zehen mein ho wahan se shuru karein: koi khayal, koi sawal, ya aap ke din ki koi baat. | |
| `chat.counter` | {{used}} of {{max}} characters | {{used}} / {{max}} huroof | |
| `chat.you` | You | Aap | |
| `chat.mindmate` | MindMate | MindMate | |
| `chat.log` | Conversation | Guftagu | |
| `chat.inputLabel` | Your message | Aap ka paigham | |
| `chat.rateLimited` | You are sending messages quickly. Please wait a little, then try again. Your message is kept. | Aap bohat tezi se paigham bhej rahe hain. Thora intezar karein, phir dobara koshish karein. Aap ka paigham mehfooz hai. | |
| `chat.rateLimitedWait` | You are sending messages quickly. Please wait about {{seconds}} seconds, then try again. Your message is kept. | Aap bohat tezi se paigham bhej rahe hain. Taqreeban {{seconds}} second intezar karein, phir dobara koshish karein. Aap ka paigham mehfooz hai. | |

## Why this reply

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `why.toggle` | Why this reply? | Ye jawab kyun? | |
| `why.strategy.reflect` | Your message sounded like it might be hard to carry, so MindMate reflected it back gently and asked instead of telling. | Aap ki baat kuch bhaari si lagi, is liye MindMate ne narmi se aap ki baat aap ko wapas sunayi aur batane ke bajaye poocha. | |
| `why.strategy.support` | Your message sounded steady, so MindMate kept the reply light and supportive. | Aap ki baat itminan wali lagi, is liye MindMate ne jawab halka aur saath dene wala rakha. | |
| `why.strategy.clarify` | MindMate wasn't sure it understood, so it asked instead of guessing. | MindMate ko yaqeen nahi tha ke wo theek samjha, is liye andaza lagane ke bajaye poocha. | |
| `why.act.discuss` | It answered and kept the conversation going. | Is ne jawab diya aur baat aage barhayi. | |
| `why.act.reflect` | It put your words back to you, so you can see if they fit. | Is ne aap ke alfaaz aap ko wapas sunaye, taake aap dekh sakein ke wo theek baithte hain ya nahi. | |
| `why.act.summarize` | You've been on this topic for a while, so it summed up what you've said. | Aap kaafi der se is topic par baat kar rahe hain, is liye is ne aap ki baaton ka khulasa kiya. | |
| `why.act.ask_one_question` | It asked one short question to understand you better. | Aap ko behtar samajhne ke liye is ne aik chhota sa sawal poocha. | |
| `why.act.offer_guidance` | You asked for ideas, so it offered a few to consider. They're suggestions, not instructions. | Aap ne ideas maange, is liye is ne sochne ke liye kuch diye. Ye sirf suggestions hain, hukum nahi. | |
| `why.act.challenge_gently` | It noticed an "always" or "never" and gently offered another way to look at it. | Is ne "hamesha" ya "kabhi nahi" jaisi baat notice ki aur narmi se doosra pehlu dikhaya. | |
| `why.act.clarify` | It asked what you meant, because your message could be read more than one way. | Is ne poocha ke aap ka matlab kya tha, kyunke aap ki baat aik se zyada tarah samjhi ja sakti thi. | |
| `why.feeling` | Possible feeling: {{feeling}}. This is a guess, not a fact, and only you can say if it's right. | Mumkin hai aap {{feeling}} mehsoos kar rahe hon. Ye sirf andaza hai, haqeeqat nahi, aur sahi hai ya nahi ye sirf aap bata sakte hain. | |
| `why.feelings.joy` | good | khush | |
| `why.feelings.sadness` | low | udaas | |
| `why.feelings.fear_anxiety` | worried | pareshan | |
| `why.feelings.anger` | frustrated | gusse mein | |
| `why.feelings.neutral` | okay | theek | |
| `why.fallback` | This reply is a ready-made one. MindMate uses these when a fresh reply isn't available or doesn't pass its checks. | Ye pehle se likha hua jawab hai. Jab naya jawab mojood na ho ya MindMate ki checks se na guzre, tab ye diya jata hai. | |
| `why.rules.footer` | MindMate never diagnoses. If this reading is off, just say so in your next message. | MindMate kabhi diagnosis nahi karta. Agar ye andaza ghalat hai to agle message mein bata dein. | |

## Insight card

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `insight.label` | A question, not a conclusion | Sawal hai, faisla nahi | |
| `insight.basisDays` | Based on what you wrote on {{count}} different days | Aap ki {{count}} alag dinon ki baaton se | |
| `insight.basisEarlier` | Based on things you wrote earlier | Aap ki pehle likhi baaton se | |
| `insight.yourWords` | Your words | Aap ke alfaaz | |
| `insight.notRight` | That's not right | Ye theek nahi | |
| `insight.removed` | Thanks for telling me. MindMate won't suggest this again. | Batane ka shukriya. MindMate ye dobara nahi kahe ga. | |
| `insight.failed` | That didn't save. Please try again. | Ye save nahi hua. Dobara koshish karein. | |
| `insight.how.toggle` | How was this worked out? | Ye kaise samjha gaya? | |
| `insight.how.compare` | MindMate compared your messages that mention this topic with your other messages, and checked how often this feeling came up in each. | MindMate ne wo messages jin mein ye topic aaya, aap ke baqi messages se milaye, aur dekha ke dono mein ye jazba kitni baar aaya. | |
| `insight.how.spread` | A question is only offered when the topic has come up on several different days, spread over time. | Sawal tabhi poocha jata hai jab ye topic kai alag dinon par, waqt ke saath saath aaya ho. | |
| `insight.how.scores` | Scores from 0 to 1 (higher means a clearer link): {{primary}}, and {{jeffreys}} on a second check with a different starting assumption. | 0 se 1 tak score (zyada ka matlab zyada wazeh taalluq): {{primary}}, aur mukhtalif shuruati andaze wali doosri check mein {{jeffreys}}. | |
| `insight.how.bar` | Both had to pass a bar. The bar gets stricter when many topic and feeling pairs are checked at once, so chance matches are less likely to show up. | Dono ko aik had paar karni thi. Jab aik saath bohat se topic aur jazbaat ke jore check hon to ye had sakht ho jati hai, taake ittefaqi milaap kam nazar aayen. | |
| `insight.how.policy` | Rules: {{version}}. The numbers in these rules are placeholders that are still being reviewed. | Rules: {{version}}. In rules ke numbers abhi aarzi hain aur un ka jaiza liya ja raha hai. | |
| `insight.rules.noCause` | This means the two came up together. It doesn't mean one causes the other. | Is ka matlab hai ke ye dono saath saath aaye. Is ka ye matlab nahi ke aik doosre ki wajah hai. | |

## Patterns

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `patterns.title` | Patterns | Rujhanat | |
| `patterns.intro` | Sometimes a topic and a feeling keep turning up together in what you write. MindMate shows them here as questions, with your own words, so you can decide if they fit. They are not conclusions. | Kabhi kabhi aap ki baaton mein koi topic aur koi jazba baar baar saath aate hain. MindMate unhein yahan sawal ki soorat mein, aap ke apne alfaaz ke saath dikhata hai, taake aap khud faisla karein ke wo theek hain ya nahi. Ye nateeje nahi hain. | |
| `patterns.hint` | If one doesn't fit, choose "That's not right" and it won't come back. | Agar koi theek na lage to "Ye theek nahi" chunein, wo dobara nahi aaye ga. | |
| `patterns.loading` | Looking through your notes… | Aap ke notes dekhe ja rahe hain… | |
| `patterns.count` | Questions shown: {{count}} | Dikhaye gaye sawal: {{count}} | |
| `patterns.emptyTitle` | Nothing to show yet | Abhi dikhane ko kuch nahi | |
| `patterns.emptyBody` | Patterns appear only when the same topic and feeling come up together on several different days. Until then this page stays empty, and that's normal. There is nothing you need to do. | Patterns tabhi nazar aate hain jab aik hi topic aur jazba kai alag dinon par saath aayen. Tab tak ye page khaali rehta hai, aur ye bilkul normal hai. Aap ko kuch karne ki zaroorat nahi. | |
| `patterns.unavailable` | Patterns can't be worked out right now. | Abhi patterns nahi nikale ja sakte. | |
| `patterns.error` | Patterns didn't load. | Patterns load nahi huay. | |
| `patterns.retry` | Try again | Dobara koshish karein | |
| `patterns.offline` | You're offline. Patterns will load when you're back online. | Aap offline hain. Internet wapas aane par patterns load ho jayenge. | |

## Mood scale

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `mood.scale.1` | Very low | Bohat low | |
| `mood.scale.2` | Low | Low | |
| `mood.scale.3` | Okay | Theek thaak | |
| `mood.scale.4` | Good | Acha | |
| `mood.scale.5` | Very good | Bohat acha | |

## Check-in

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `checkin.title` | Check-in | Check-in | |
| `checkin.intro` | A quick note of how you are, only if you want to. | Apni halat ka chhota sa note, sirf agar aap chahein. | |
| `checkin.prompt` | How's your mood right now? | Is waqt mood kaisa hai? | |
| `checkin.scaleHint` | 1 is very low, 5 is very good. | 1 ka matlab bohat low, 5 ka matlab bohat acha. | |
| `checkin.noteLabel` | Add a note (optional) | Note likhein (zaroori nahi) | |
| `checkin.save` | Save check-in | Check-in save karein | |
| `checkin.saving` | Saving… | Save ho raha hai… | |
| `checkin.chooseFirst` | Choose a point on the scale first. | Pehle scale par koi point chunein. | |
| `checkin.saved` | Saved at {{time}}. | {{time}} par save ho gaya. | |
| `checkin.error` | That didn't save. Your choice and note are still here. | Ye save nahi hua. Aap ka intikhab aur note yahin mojood hain. | |
| `checkin.todayTitle` | Today | Aaj | |
| `checkin.todayEmpty` | Nothing saved today. | Aaj abhi kuch save nahi hua. | |
| `checkin.todayLoading` | Loading today's check-ins… | Aaj ke check-ins load ho rahe hain… | |
| `checkin.todayError` | Today's check-ins didn't load. | Aaj ke check-ins load nahi huay. | |

## Trends

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `trends.title` | Trends | Trends | |
| `trends.intro` | Your check-ins over the last {{days}} days. Higher means a better mood. | Pichhle {{days}} din ke aap ke check-ins. Upar ka matlab behtar mood. | |
| `trends.loading` | Loading your check-ins… | Aap ke check-ins load ho rahe hain… | |
| `trends.error` | Your trends didn't load. | Trends load nahi huay. | |
| `trends.retry` | Try again | Dobara koshish karein | |
| `trends.emptyTitle` | No check-ins in the last {{days}} days | Pichhle {{days}} din mein koi check-in nahi | |
| `trends.emptyBody` | When you check in, your days show up here. | Jab aap check-in karein ge, aap ke din yahan nazar aayen ge. | |
| `trends.goCheckIn` | Go to Check-in | Check-in par jayein | |
| `trends.rising` | Your check-ins show a gentle rise over your last {{n}} days with a check-in. | Check-in wale pichhle {{n}} dinon mein aap ke check-ins halka sa upar jaate nazar aate hain. | |
| `trends.falling` | Your check-ins show a gentle dip over your last {{n}} days with a check-in. | Check-in wale pichhle {{n}} dinon mein aap ke check-ins halka sa neeche jaate nazar aate hain. | |
| `trends.fallingTalk` | If you want, you can talk it through. | Agar chahein to is par baat kar sakte hain. | |
| `trends.flat` | Your last {{n}} days of check-ins don't show a clear move up or down. | Check-in wale pichhle {{n}} dinon mein koi wazeh upar ya neeche ka rukh nazar nahi aata. | |
| `trends.notEnough` | A trend needs check-ins on at least {{min}} days within {{days}} days. So far: {{n}}. | Trend dekhne ke liye {{days}} din ke andar kam az kam {{min}} dinon par check-in chahiye. Abhi tak: {{n}}. | |
| `trends.notEnoughNoMin` | There aren't enough check-ins yet to see a trend. So far: {{n}}. | Trend dekhne ke liye abhi check-ins kaafi nahi. Abhi tak: {{n}}. | |
| `trends.unavailable` | The trend can't be worked out right now. | Abhi trend nahi nikala ja sakta. | |
| `trends.scope` | This describes your check-ins only, and it can change as you add more. | Ye sirf aap ke check-ins ki baat hai, aur mazeed check-ins ke saath badal sakti hai. | |
| `trends.daysCount` | Days with a check-in: {{n}} | Check-in wale din: {{n}} | |
| `trends.how.toggle` | How is this worked out? | Ye kaise nikala jata hai? | |
| `trends.how.method` | MindMate uses a standard test for steady movement (the Mann-Kendall test) on your daily averages. It names a direction only when there are enough days and the result is clear by its rules. | MindMate aap ki rozana average par aik aam test (Mann-Kendall test) chalata hai jo mustaqil tabdeeli dekhta hai. Ye sirf tab koi rukh batata hai jab din kaafi hon aur nateeja is ke rules ke mutabiq wazeh ho. | |
| `trends.how.higher` | A higher value means a better mood (1 is very low, 5 is very good). | Zyada value ka matlab behtar mood (1 bohat low, 5 bohat acha). | |
| `trends.how.limits` | It needs at least {{min}} days and p below {{alpha}}. | Is ke liye kam az kam {{min}} din aur p {{alpha}} se kam hona chahiye. | |
| `trends.how.days` | Days with a check-in | Check-in wale din | |
| `trends.how.slope` | Sen's slope (points per check-in day) | Sen's slope (har check-in din ke points) | |
| `trends.how.policy` | Rules: {{version}}. These limits are placeholders that are still being reviewed. | Rules: {{version}}. Ye hudood abhi aarzi hain aur un ka jaiza liya ja raha hai. | |
| `trends.chartLabel` | Daily average mood from 1 (very low) to 5 (very good), {{count}} days with a check-in. Latest: {{latest}} on {{day}}. | Rozana ausat mood, 1 (bohat low) se 5 (bohat acha) tak, {{count}} check-in wale din. Aakhri: {{latest}}, {{day}} ko. | |
| `trends.tableCaption` | Daily averages | Rozana average | |
| `trends.colDay` | Day | Din | |
| `trends.colAverage` | Average (1–5) | Average (1–5) | |
| `trends.colCount` | Check-ins | Check-ins | |

## What I remember

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `memory.title` | What I remember | Mujhe kya yaad hai | |
| `memory.intro` | This list holds only what you add. MindMate doesn't fill it in from your chats, and right now it doesn't use the list when replying. | Is list mein sirf wo hai jo aap shamil karein. MindMate aap ki baat cheet se is mein kuch nahi dalta, aur filhal jawab dete waqt is list ko istemal nahi karta. | |
| `memory.introControl` | You can edit or delete any note. Nothing here is a judgement about you. | Aap koi bhi note badal ya delete kar sakte hain. Yahan kuch bhi aap ke baare mein faisla nahi hai. | |
| `memory.addLabel` | Something you'd like MindMate to keep | Koi baat jo aap MindMate ke paas rakhna chahein | |
| `memory.add` | Add | Shamil karein | |
| `memory.adding` | Adding… | Shamil ho raha hai… | |
| `memory.added` | Added. | Shamil ho gaya. | |
| `memory.loading` | Loading your notes… | Aap ke notes load ho rahe hain… | |
| `memory.loadError` | Your notes didn't load. | Aap ke notes load nahi huay. | |
| `memory.error` | That didn't work. Please try again. | Ye nahi ho saka. Dobara koshish karein. | |
| `memory.empty` | Nothing here yet. | Abhi yahan kuch nahi. | |
| `memory.emptyBody` | Add things you'd like kept, like a reminder or how you like to study. | Wo baatein shamil karein jo aap rakhna chahein, jaise koi reminder ya aap kaise parhna pasand karte hain. | |
| `memory.addedOn` | Added {{date}} | {{date}} ko shamil kiya | |
| `memory.edit` | Edit | Badlein | |
| `memory.editLabel` | Edit this note | Ye note badlein | |
| `memory.save` | Save | Save karein | |
| `memory.saving` | Saving… | Save ho raha hai… | |
| `memory.cancel` | Cancel | Cancel | |
| `memory.delete` | Delete | Delete | |
| `memory.confirmDelete` | Delete this note? This can't be undone. | Ye note delete karna hai? Ye wapas nahi hoga. | |
| `memory.confirmDeleteYes` | Yes, delete | Haan, delete karein | |
| `memory.deleting` | Deleting… | Delete ho raha hai… | |
| `memory.deleted` | Deleted. | Delete ho gaya. | |

## Settings

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `settings.title` | Settings | Settings | |
| `settings.languageTitle` | Language | Zaban | |
| `settings.languageHint` | MindMate replies in the language you write in. This changes the app's buttons and labels. | MindMate usi zaban mein jawab deta hai jis mein aap likhte hain. Is se app ke buttons aur labels badalte hain. | |
| `settings.lang.en` | English | English | |
| `settings.lang.roman_ur` | Roman Urdu | Roman Urdu | |
| `settings.themeTitle` | Theme | Theme | |
| `settings.theme.system` | Match my device | Device ke mutabiq | |
| `settings.theme.dawn` | Dawn (light) | Dawn (roshan) | |
| `settings.theme.dusk` | Dusk (dark, for night) | Dusk (gehra, raat ke liye) | |
| `settings.dataTitle` | Your data | Aap ka data | |
| `settings.exportBody` | Download a file (JSON) with everything saved for your account. | Aik file (JSON) download karein jis mein aap ke account ka sara saved data ho. | |
| `settings.export` | Download my data | Mera data download karein | |
| `settings.exporting` | Preparing your file… | File tayyar ho rahi hai… | |
| `settings.exportDone` | Your data file was downloaded. | Aap ki data file download ho gayi. | |
| `settings.exportError` | We couldn't export your data. Please try again. | Aap ka data export nahi ho saka. Dobara koshish karein. | |
| `settings.consentTitle` | Your agreement | Aap ki ijazat | |
| `settings.consentGiven` | You agreed on {{date}}. | Aap ne {{date}} ko ijazat di. | |
| `settings.consentHow` | To stop MindMate using your data, delete your account below. That erases everything. | Agar aap chahte hain ke MindMate aap ka data istemal na kare, to neeche apna account delete karein. Is se sab kuch mit jata hai. | |
| `settings.accountTitle` | Account | Account | |
| `settings.signOut` | Sign out | Sign out karein | |
| `settings.deleteTitle` | Delete account | Account delete karein | |
| `settings.deleteBody` | This permanently deletes your account and everything saved in it: conversations, check-ins, notes and your agreement. | Is se aap ka account aur us mein save sab kuch hamesha ke liye delete ho jaye ga: guftagu, check-ins, notes aur aap ki ijazat. | |
| `settings.deleteAccount` | Delete my account | Mera account delete karein | |
| `settings.deleteDialogTitle` | Delete your account? | Kya apna account delete karna hai? | |
| `settings.deleteDialogBody` | This can't be undone. Download your data first if you want a copy. | Ye wapas nahi ho sakta. Agar copy chahiye to pehle apna data download kar lein. | |
| `settings.typeToConfirm` | Type DELETE to confirm | Tasdeeq ke liye DELETE likhein | |
| `settings.confirmWord` | DELETE | DELETE | |
| `settings.deleteCancel` | Cancel | Cancel | |
| `settings.deleteConfirm` | Yes, delete my account | Haan, mera account delete karein | |
| `settings.deleting` | Deleting… | Delete ho raha hai… | |
| `settings.deleteFailed` | We couldn't delete your account right now. Please try again later. | Abhi aap ka account delete nahi ho saka. Baad mein dobara koshish karein. | |
| `settings.deleteUnavailable` | Account deletion isn't available right now. Please try again later. | Account delete karna abhi mumkin nahi. Baad mein dobara koshish karein. | |

## Help now

| Key | English | Roman Urdu draft | Reviewer note |
|---|---|---|---|
| `help.title` | Help now | Abhi madad | |
| `help.provenance` | These contacts are added by people on the MindMate team, not by the AI. | Ye rabte MindMate team ke logon ne shamil kiye hain, AI ne nahi. | |
| `help.callPrefix` | Call | Call karein: | |
| `help.loading` | Loading contacts… | Rabte load ho rahe hain… | |
| `help.empty` | No contacts are listed right now. | Is waqt koi rabta mojood nahi. | |
| `help.error` | The contact list didn't load. | Rabton ki list load nahi hui. | |
| `help.retry` | Try again | Dobara koshish karein | |
| `help.cached` | Showing the list saved on this device on {{date}}. | Is device par {{date}} ko save hui list dikhayi ja rahi hai. | |
| `help.offlineNoCache` | You're offline, and the list hasn't been saved on this device yet. | Aap offline hain, aur ye list abhi is device par save nahi hui. | |
| `help.devEmpty` | Developer notice: crisis_resources has no active rows. Release is blocked until people add and check the contacts. | Developer notice: crisis_resources mein koi active row nahi. Jab tak log rabte shamil aur check na karein, release ruki hui hai. | |
