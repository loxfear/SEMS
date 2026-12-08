// Talking: conversations with the neighbours where you pick what to say, chats they have with each other, and thoughts
// that fit how your life is going. Pure data + helpers (no DOM). One-liners live with whoever says them
// (neighbors.js, party.js, pub.js, traits.js); comments on what you're doing are in social.js.
import { fresh, heard, fill } from './lines.js';

/**
 * What they open with, then your choices: [what you say, what they say back, friendship, extras].
 * extras: r (romance) · mood (you end up feeling it) · trait (only people with that trait think of saying it)
 */
export const CONVOS = {
  gary: [
    { say: "Notice anything different about the lawn? Go on. Take your time.", re: [
      ["It's shorter?", "FOUR MILLIMETRES. You've got the eye. I knew it.", 8],
      ['Is it... grass?', "It's a ryegrass blend and you've hurt it.", -3],
      ['You need a hobby.', 'This IS the hobby. The hobby has a hobby. I polish the mower.', 1],
      ['I ate some of it once.', "That explains the patch. I respect the honesty. Stay off it.", 5, { trait: 'glutton' }]] },
    { say: "I've bought a leaf blower. My wife says it's me or the leaf blower.", re: [
      ['So how is single life?', 'Windy. Very tidy. I cry a bit.', 6],
      ['Keep the wife, Gary.', "You haven't heard it on turbo.", 2],
      ["There aren't any leaves. It's all lawn.", "That's how GOOD it is.", 5]] },
    { say: "Someone's been putting their rubbish in my bin. I dusted it for prints.", re: [
      ['It was me.', "I know. I've got your yoghurt in an evidence bag.", -4, { mood: 'guilty' }],
      ['It was Karen.', "Oh, it's ON. I've been saving a prawn for this.", 7],
      ['It was the raccoons.', "They've got thumbs, you know. And motive.", 4],
      ['I can fix you a lock for that.', "A bin lock. A BIN LOCK. Come here, you beautiful bastard.", 10, { trait: 'bodger' }]] },
    { say: "Do I look like a man who'd own a hot tub?", re: [
      ['You look like the hot tub.', "Warm, round and always on. I'll take it.", 6],
      ['Who would get in with you?', "Nobody. That's the luxury of it.", 3],
      ['Absolutely. Speedos and all.', "I've already got the Speedos. They came with the mower.", 7, { mood: 'smug' }]] },
  ],
  jen: [
    { say: 'Quick question, can you feel your legs? I stopped around Tuesday.', re: [
      ['Please sit down.', "If I sit down the thoughts catch up. Can't have that.", 5],
      ['Who needs legs?', 'EXACTLY. Legs are a mindset.', 4],
      ["What are you running from?", "...Wow. Okay. That's eighty quid with my therapist.", 2],
      ['Race you to the bus stop.', "FINALLY. I've already won but I love your energy.", 10, { trait: 'gym' }]] },
    { say: "I've gone off solid food. It slows you down on the corners.", re: [
      ['Come in, I have a sandwich.', "What kind? No. Don't tell me. ...What kind?", 7],
      ['What do you eat?', 'Gel. I eat gel. My burps are lime now.', 4],
      ['That sounds insane.', "Insane people don't have this resting heart rate.", -1]] },
    { say: 'My watch says I died at 6:40 this morning.', re: [
      ['How was it?', "Good split time, actually. Personal best.", 7],
      ['Get a new watch.', "It's never been wrong. It knew about the divorce.", 3],
      ['You look all right for it.', "That's the electrolytes. I'm 40% salt.", 5, { r: 1 }]] },
    { say: "I did a marathon for charity. Nobody asked me to. There wasn't one on.", re: [
      ['Which charity?', "I hadn't thought that far. I was going too fast.", 5],
      ["Here's a hug.", 'Is this what stopping feels like? Oh no. Oh, I like it.', 8],
      ['Twenty-six miles of nothing?', "Twenty-seven. I got lost and then I got angry.", 3]] },
  ],
  karen: [
    { say: "I've measured your hedge. We need to talk about your hedge.", re: [
      ['How big is it?', "Illegal. It's ILLEGAL big.", 2],
      ['Were you in my garden at night?', "I was in the COMMUNITY'S garden, from your side.", -2],
      ['I love what you do for this street.', "...Nobody's ever said that. I'll lose the paperwork. Once.", 9],
      ["I'll see your hedge and raise you Gary's bins.", "Photographs? You have PHOTOGRAPHS? Come closer.", 10, { trait: 'gossip' }]] },
    { say: "I've started a petition. I forget what about, but it's got eleven signatures.", re: [
      ['Give me the pen.', "Twelve! They said I couldn't organise a thing after the fire.", 8],
      ['What if it bans petitions?', "Then I'd have to petition it. Don't play with me.", 4],
      ['No.', "I've written down 'no'. And your name. And your smell.", -6]] },
    { say: "Is that music I can hear coming from your house? Or is it somebody being murdered?", re: [
      ['Bit of both.', "Well, keep it under sixty decibels. The murder too.", 3],
      ["You're welcome to come and dance.", "I don't dance. I had ONE lesson. There was an incident.", 7],
      ['It is called ART, Karen.', "So was my ex-husband. Arthur. Also too loud.", 5],
      ["I'll turn it UP.", "You wouldn't. ...Oh, you would. Finally, a worthy one.", 8, { trait: 'menace' }]] },
    { say: "People say I'm difficult. Do YOU think I'm difficult?", re: [
      ['Yes.', "Good. I've worked very hard on it.", 5],
      ['No!', "Liar. I can smell it. It smells like your recycling.", -2],
      ["You're the most fun on this street.", "Don't. I'll cry, and then I'll report myself for it.", 7, { r: 2 }]] },
  ],
  pickles: [
    { say: "You've got the old Henderson place. They never found all of Henderson.", re: [
      ['Which bits are missing?', "The good bits. Mind the loft.", 5],
      ['You are making that up.', "I'm ninety-one. I haven't got time to make things up.", 4],
      ["I've been sleeping on a lump.", "Say hello to him from me. He owes me a ladder.", 7, { mood: 'haunted' }]] },
    { say: "I was a very handsome man, you know. There's a statue. It fell on someone.", re: [
      ["You've still got it.", "I have. It's in a jar.", 7, { r: 1 }],
      ['Who did it fall on?', "The sculptor. Best reviews he ever had.", 5],
      ['I bet you were trouble.', "I'm STILL trouble. I'm just slower at the getaway.", 8]] },
    { say: "Do you want a boiled sweet? It's been in this pocket since the war.", re: [
      ['Which war?', "There was a disagreement at the bowls club.", 5],
      ['Yes please.', "Brave. Don't bite it. It bites back.", 6, { mood: 'queasy' }],
      ['No, thank you.', "Suit yourself. More fluff for me.", 0],
      ["Ooh, I'll have all of them.", "A proper appetite! They'll name a ward after you.", 11, { trait: 'glutton' }]] },
    { say: "Shh. If we don't move, the young people can't see us.", re: [
      ['...', "...Good. GOOD. You're a natural.", 8],
      ['I am the young people.', "With those knees? Pull the other one.", 4],
      ['HELLO EVERYONE!', "You've doomed us. They'll want to do a survey.", -4],
      ["I haven't spoken to anyone since Sunday.", "I was out Sunday. I saw you through the window. Beautiful work.", 10, { trait: 'loner' }]] },
  ],
  dave: [
    { say: "Quick! What year is it? Don't look at me, look natural.", re: [
      ['1994.', "Oh, thank God. I thought I'd missed my wedding.", 6],
      ['Go to bed, Dave.', "Where IS bed? They moved it. They're always moving it.", 4],
      ['It is the year of DAVE.', "I KNEW IT. *hic* I'll get my robe.", 9]] },
    { say: "I'm not drunk. I'm marinating.", re: [
      ['In what?', "Regret, mostly. Hints of cherry.", 6],
      ['For how long?', "Since the millennium. I'm going to be DELICIOUS.", 5],
      ["Here's some water.", "Wet air? No thank you. I've seen what it does to ships.", 2],
      ['Budge up, I brought two cans.', "You're my wife now. I don't make the rules.", 11, { trait: 'party', mood: 'tipsy' }]] },
    { say: "I told a lamp post everything last night. It's gone very quiet since.", re: [
      ['Lamp posts can keep a secret.', "That one's plugged in, though. Who's on the other END?", 6],
      ['What did you tell it?', "That I love it. Then I was sick on it. Classic Dave.", 7],
      ['You can talk to me, you know.', "Oh no. My eyes are leaking. Who's doing that?", 9, { r: 2 }]] },
    { say: "Have you got any trousers I could borrow? These ones are somebody's.", re: [
      ["Whose?", "Somebody tall. Somebody who'll be COLD.", 5],
      ['Take mine.', "While you're WEARING them? You're the kindest person alive.", 8],
      ['Trousers are optional on this street.', "That's what I told the bus driver! That's what I TOLD him!", 10, { trait: 'shameless' }],
      ['No, Dave.', "Fair enough. I'll ask the scarecrow again.", 0]] },
  ],
  tash: [
    { say: "Quick, say something relatable. We're live. Four people are watching. One is my mum.", re: [
      ['Hi Tash\'s mum!', "She's left. She always leaves. Content.", 6],
      ['I have never been on camera.', "Raw. Authentic. Unfiltered. Say it again but sadder.", 5],
      ['Get that out of my face.', "And THAT, guys, is what we call engagement.", 3],
      ['*does a little dance*', "We're trending! In this postcode! Marry me. For the views.", 11, { trait: 'shameless' }]] },
    { say: "A brand sent me a free mattress. I have to sleep on it in public. Can I use your lawn?", re: [
      ['Go on, then.', "You're a legend. I'll tag your house. Your house has followers now.", 8],
      ['What do I get?', "Exposure. And a ten percent off code for mattresses.", 4],
      ['Absolutely not.', "Fine. I'll do it on Gary's. He'll FLIP.", 2]] },
    { say: "Be honest. Is my face doing the thing? The influencer thing?", re: [
      ['It is doing the thing.', "Thank GOD. It took eight months and a ring light.", 6],
      ['What thing?', "*the thing* ...Yeah. That.", 3],
      ['You look like a normal human.', "Oh no. Oh no, that's the worst thing anyone has ever said.", -3],
      ['Your face is perfect.', "Stop. No, go on. Say it to the camera.", 9, { r: 2 }]] },
    { say: "Be honest. Is my ring light too much? Gary said I look like a lighthouse.", re: [
      ['You look radiant.', "RADIANT. Can you say that again, but to the camera?", 8],
      ['Ships are turning round, Tash.', "...That's actually a great caption. I'm stealing it.", 6],
      ['Turn it off for once.', "And then what? Just... exist? Unfiltered? Absolutely not.", 2],
      ["I'd follow you.", "*gasps* Follow me where? On what? Say the platform.", 10, { trait: 'charmer' }]] },
  ],
  derek: [
    { say: "Mind if I sweep your front? The signal round here's suggestive.", re: [
      ['Go for it.', "*beep* ...Bottle cap. *beep* ...Bottle cap. I'm on a streak.", 7],
      ['What are you hoping to find?', "Gold. Purpose. My wedding ring. In that order.", 6],
      ['Get off my lawn.', "Technically I'm UNDER your lawn. Spiritually.", -2],
      ['I built my own detector once.', "From WHAT? ...A toaster? You mad, beautiful genius.", 11, { trait: 'bodger' }]] },
    { say: "Found a Victorian coin this morning. Well. A 2004 coin. But it was old-ish.", re: [
      ['Congratulations!', "Thank you. Nobody ever says that. My wife says 'Derek'.", 8],
      ['Worth anything?', "Ten pence. Exactly ten pence. It was a ten pence.", 4],
      ['You need a new hobby.', "I need a new LIFE. This is the hobby.", 2]] },
    { say: "Between us: there's something big under the bus stop. I've told nobody. Except the council. And my blog.", re: [
      ["I'll help you dig.", "At night. Bring a spoon. Big spoon.", 9],
      ['Is it a pipe?', "...It's probably a pipe.", 3],
      ['I can keep a secret.', "I KNEW you were the right sort. You've got a quiet face.", 8, { trait: 'loner' }]] },
    { say: "Do you know what a beep means? It means hope. Do you know what the next beep means? Another ring pull.", re: [
      ['Why keep going?', "Because one day it won't be a ring pull. It'll be two ring pulls. Joined.", 7],
      ["What's the best thing you've found?", "A gold tooth. Still in the man. We're friends now.", 8],
      ['Have you tried the beach?', "The beach has rules, and a man called Clive with a bigger detector.", 5],
      ['Can I have a go?', "*hands over the headphones, tearful* ...Nobody's ever asked.", 11, { trait: 'loner' }]] },
  ],
  joan: [
    { say: "You've got kind eyes. Lend us twenty quid till Thursday.", re: [
      ['Which Thursday?', "A Thursday. There's loads of 'em.", 5],
      ['Here you go, Nana.', "Lovely. You'll never see this again. Good lesson for you.", 8],
      ['No.', "Hard as nails. I like you. I'm still taking your bins.", 3],
      ['Double or nothing on a coin toss?', "Now you're TALKING. Heads, I win. Tails, you lose.", 11, { trait: 'chancer' }]] },
    { say: "I had five husbands, you know. Not all at the same time. Mostly.", re: [
      ["What happened to them?", "Two died, two ran, one's in the shed. He likes it in there.", 6],
      ['You legend.', "I was a FOX. I'm still a fox. An old one with a hip.", 8],
      ['Number six?', "Cheeky! ...What are you doing Saturday?", 9, { r: 3 }]] },
    { say: "Some lad on a scooter nearly hit me. So I hit him first. With the trolley.", re: [
      ['Good.', "That's what I said! Then I said worse.", 8],
      ['That was probably Kyle.', "KYLE. I'll remember that. I'll remember it at the funeral.", 7],
      ['You can\'t just hit people.', "I'm ninety-three, darling. I can do what I like.", 2],
      ['Teach me.', "Elbows. It's all in the elbows. And the element of surprise.", 10, { trait: 'menace' }]] },
    { say: "The bingo caller called me a cheat. I've never cheated. I've been very lucky, forty-one times in a row.", re: [
      ['That is very lucky.', "Isn't it! God loves me. And so does the man who prints the cards.", 8],
      ['How do you do it?', "Big handbag. Spare cards. Don't tell the vicar.", 9, { trait: 'chancer' }],
      ['That sounds like cheating, Joan.', "Watch your mouth, or I'll watch it for you.", -2]] },
  ],
  kyle: [
    { say: "Yo! You got a charger? Phone's dead and so's the scooter. And I think my knee.", re: [
      ['Come in, plug in.', "Bruv. You're like my nan. But you've got Wi-Fi.", 8],
      ['Whose scooter is that?', "...Mine. Since about four o'clock.", 2],
      ['You need a helmet.', "My helmet is CONFIDENCE.", 3]] },
    { say: "Rate my trick. Watch. Watch. WATCH. ...That wasn't it. Watch again.", re: [
      ['Ten out of ten.', "BRUV. I'm putting that on my CV.", 8],
      ['You fell off.', "That's PART of it. It's called the drop.", 3],
      ['Let me have a go.', "No way. ...Okay, one go. Don't tell anyone I'm being nice.", 9, { mood: 'hyped' }],
      ['Watch THIS.', "*stares* ...Did you just... teach me?", 11, { trait: 'party' }]] },
    { say: "Nana Joan hit me with a trolley. Like, FULLY. Is that legal?", re: [
      ['You probably deserved it.', "I did, though. I did deserve it.", 6],
      ["That's assault, Kyle.", "That's what I said! She said 'that's life, Kyle'.", 4],
      ['Respect Nana Joan.', "I do now, bro. I do now.", 7]] },
    { say: "My mum says I'm grounded. But I'm outside. So I'm not, am I? That's science.", re: [
      ['That is not science.', "It is if you do it fast enough.", 3],
      ['Go home, Kyle.', "Which one? I've got three. Mum's, Nan's, and the bus shelter.", 5],
      ['Genius.', "THANK you. Somebody gets it. Tell my mum.", 8],
      ['Want to hide here?', "Bruv. Bruv. You're my favourite adult.", 11, { trait: 'party' }]] },
  ],
  bob: [
    { say: "Haven't seen you at church. That's fine. He sees you. Everywhere. Even in the shower.", re: [
      ['That is horrifying.', "I know! I've never had a peaceful wash in thirty years.", 6],
      ["I'll come on Sunday.", "Wonderful! Sit at the back. The front's for the shouters.", 8],
      ['I worship the sofa.', "Honestly? Me too, on Mondays.", 5]] },
    { say: "I'm doing a sponsored silence for the church roof. I'm on minute four. It's agony.", re: [
      ['...', "...You're very good at this. Teach me.", 8],
      ['How much have you raised?', "Eleven pounds and a button. People pay MORE if I keep talking.", 5],
      ['Who talks most in your congregation?', "Karen. Every hymn, a complaint. She sings them in harmony.", 9, { trait: 'gossip' }]] },
    { say: "Do you believe in love at first sight? Asking for me. The lady at the cake stall.", re: [
      ['Go for it, Bob.', "Right. Yes. I'll pray on it. Then I'll buy every cake.", 8],
      ['Are vicars allowed?', "Oh yes. We're allowed loads. Ask me about the wine.", 6],
      ['Practise on me.', "...Your eyes are like... a well-kept churchyard. Was that good?", 10, { trait: 'romantic', r: 2 }]] },
    { say: "The collection plate came back with a button, a betting slip and a tooth. I think the tooth's Joan's.", re: [
      ['Give it back to her.', "I tried. She said it's a donation. She's very generous with her teeth.", 7],
      ['Did the betting slip win?', "...Forty quid. The Lord provides. Through the 3:15 at Kempton.", 9, { trait: 'chancer' }],
      ['Disgusting.', "It's the house of God, not the house of hygiene.", 4]] },
  ],
  roxy: [
    { say: "I've been awake for nineteen hours. If I fall asleep standing up, just lean me on something.", re: [
      ['Come sit on my step.', "Bless you. If I start snoring, it's medical.", 8],
      ['Coffee?', "Marry me. Then make the coffee.", 9],
      ["I'm awake at night too!", "A fellow vampire! We should start a club. Nobody would come.", 10, { trait: 'night' }]] },
    { say: "Don't eat the sausage rolls at the hospital canteen. Just. Trust me.", re: [
      ['Why?', "I've seen the bit that comes out after. That's all I'll say.", 6],
      ['Too late.', "Ah. You'll want to stay near a toilet till Friday.", 3, { mood: 'queasy' }],
      ['What CAN I eat?', "Toast. Toast has never hurt anyone. Except Derek. Long story.", 7]] },
    { say: "Hypothetically. How many grapes do you think can fit in a nose? No reason. Today.", re: [
      ['Three?', "Eleven. ELEVEN. A grown man. On a dare.", 7],
      ['Was it Dave?', "I can't say. ...It was Dave.", 9],
      ["I'm worried that's possible.", "Me too, love. Me too. Every single shift.", 8, { trait: 'worrier' }]] },
    { say: "We had a man in tonight who'd glued himself to his car. He wasn't protesting. He was just bored.", re: [
      ['How did you get him off?', "Patience. And a lot of butter.", 7],
      ['Was it Dave?', "It's always Dave. But no. Dave's glued to other things.", 9],
      ["I've done stupider.", "Don't tell me. Wait. Tell me. I need it.", 8, { trait: 'shameless' }]] },
  ],
  ted: [
    { say: "Your boiler. I could hear it from the road. It's saying goodbye.", re: [
      ['Can you fix it?', "Course I can. Tuesday. Probably. Have you got biscuits?", 6],
      ["It's always done that.", "So's my knee. Doesn't mean it's good news.", 3],
      ["How much?", "*sucks teeth for eleven seconds* ...How much have you got?", 2],
      ["I'll do it myself.", "Respect. Ring me when it's on fire. Mates' rates.", 8, { trait: 'bodger' }]] },
    { say: "I've got a van full of stuff I took out of other people's houses. Want a sink?", re: [
      ['What sort of sink?', "A good one. Mostly. It's only got one crack and it's a nice crack.", 5],
      ['Are they finished with it?', "...They will be.", 3],
      ['I want everything.', "Now THAT'S a customer. Cash only. Don't tell my wife.", 9, { trait: 'chancer' }]] },
    { say: "Want to know a trade secret? Most of the job is sucking your teeth. Go on. Suck your teeth.", re: [
      ['*sucks teeth*', "Ooh. Lovely. You'll be quoting nine hundred quid in no time.", 9],
      ['Is that why you cost so much?', "That and the biscuits. Biscuits aren't free, are they.", 5],
      ['That is a con, Ted.', "It's a CRAFT.", 2]] },
    { say: "My van's been clamped. I'm not cross. I'm impressed. Nobody's ever finished a job that fast.", re: [
      ['Want a lift?', "Go on. Mind the tools. And the sink. And the other sink.", 8],
      ['Unclamp it yourself.', "Already have. Twice. They keep coming back. Like me, on a Tuesday.", 7, { trait: 'bodger' }],
      ['Serves you right.', "*sucks teeth* ...That's going on your bill.", -1]] },
  ],
  mags: [
    { say: "Give us your hand, love. ...Oh. Oh dear. Oh, that's a long line. That's a VERY long line.", re: [
      ['Is that good?', "Depends. Do you like surprises? Wet ones?", 6],
      ['What does it mean?', "You're going to live forever, or you've got biro on your hand.", 4],
      ['Read the other one.', "Ooh. A tall dark stranger. ...It's Terry. Sorry.", 8],
      ['The moon told me you\'d say that.', "...You've got the gift. I KNEW you had the gift.", 11, { trait: 'moon' }]] },
    { say: "I had a dream about your house. It was full of ducks. Don't buy any ducks.", re: [
      ["I wasn't going to.", "That's what they all say. Then: ducks.", 5],
      ['What sort of ducks?', "Angry ones. Wearing little hats. It means money. Or ducks.", 7],
      ["Are you making this up?", "Everything's made up, love. I just do it out loud.", 3]] },
    { say: "Pick a card. Any card. ...Not that one. That one's for Terry.", re: [
      ['The Tower.', "Ooh. Big change. Or your shelf's going to fall down. Both, probably.", 7],
      ['The Lovers.', "Ooh! Who is it? It's not Terry. Is it Terry?", 9, { r: 1 }],
      ["I'll pick Terry's.", "*gasps* ...You've just married him. Spiritually. I'll get a hat.", 8],
      ['Do one for yourself.', "...Nobody's ever asked. *quietly* It says I'll be fine.", 11, { trait: 'charmer' }]] },
    { say: "My crystal ball's broken. Well. It's a fishbowl. The fish was the clever bit.", re: [
      ['Where did the fish go?', "He saw it coming. He's in a better pond.", 7],
      ['So you were making it up?', "The fish wasn't. The fish knew things.", 4],
      ['Get another fish.', "You can't just GET a psychic fish. You find them. Or they find you.", 6, { trait: 'moon' }]] },
  ],
  wendy: [
    { say: "Would you like to hold Baby? He's ever so friendly. Mostly.", re: [
      ['Go on then.', "Ah! He likes you! That's his happy bite.", 8],
      ["That's a ferret, Wendy.", "He's a BABY. A hairy, bitey baby. Like all of them.", 3],
      ["What does he eat?", "Anything. Anything at all. Have you still got all your keys?", 5],
      ["Babies are the worst.", "*gasps* ...You're right. He bit the vicar yesterday.", 6, { trait: 'worrier' }]] },
    { say: "Baby's got a playdate with Karen's cat. I'm not sure the cat knows.", re: [
      ['That will end badly.', "It'll end in a hedge. They always end in a hedge.", 6],
      ['Can I come?', "Bring a towel. And a first aid kit. And a camera.", 9],
      ["Does Karen know?", "Karen doesn't know anything. That's the fun.", 7, { trait: 'chancer' }]] },
    { say: "Does Baby look thin to you? He only had a pork pie and the postman's glove today.", re: [
      ['He looks perfect.', "He IS perfect. Say it louder, he likes to hear it.", 8],
      ['Ferrets are carnivores, Wendy.', "So's the postman, and nobody worries about HIM.", 5],
      ['Give him a vegetable.', "He'd never forgive me. He holds grudges. He's got a list.", 6, { trait: 'worrier' }]] },
    { say: "We've been asked to leave Zumba. Baby got into the instructor's leggings.", re: [
      ['While she was wearing them?', "Yes. She went up a dress size in seconds.", 9],
      ['Where will you dance now?', "Your front room? Thursdays? I'll bring the music, Baby brings chaos.", 7],
      ["That's Baby's fault.", "Don't you DARE. He was doing a move.", 2]] },
  ],
  terry: [
    { say: "Somebody's going round telling people I'm dead. I'm not, am I? I don't feel dead.", re: [
      ['You look very alive, Terry.', "Thanks. I moisturise. Nobody believes me.", 8],
      ["That... might have been me.", "*long silence* ...I'm not cross. I'm a bit sad. Want a scone?", 4],
      ["Who'd say that?", "Exactly. Who would. I'll find them. Then I'll bake for them till they feel bad.", 6]] },
    { say: "I've knitted the whole street a jumper each. Yours has got a duck on it. Mags said ducks.", re: [
      ["I love it.", "*welling up* ...Nobody ever says that. Come here.", 10, { r: 1 }],
      ["Why a duck?", "Mags said ducks. You don't argue with Mags.", 5],
      ["It's a bit tight.", "That's the duck. The duck's snug.", 3],
      ['Teach me to knit.', "Really? Oh, Terry's got a pupil. Terry's got a PUPIL.", 12, { trait: 'romantic', r: 2 }]] },
    { say: "I've been banned from another pub. They played Whitney. I had a moment. Several moments.", re: [
      ['Which song?', "I Will Always Love You. All of it. Standing on a stool.", 8],
      ["That's not banning territory.", "I took the stool home. I needed it for the ending.", 6],
      ['Sing it now.', "*clears throat* ...No. Not out here. I'll scare the foxes.", 9, { trait: 'romantic' }]] },
    { say: "People cross the road when they see me. Then I wave, and they cross back. It's like a dance.", re: [
      ["You're a big lad, Terry.", "I know. Mum said I was a healthy baby. Thirteen pounds.", 6],
      ["I'd never cross the road.", "*welling up* ...Come here. Come on. Big hug.", 11, { r: 1 }],
      ['Wear something pink.', "I'll try it. Mags said pink brings love. And bees.", 8]] },
  ],
  postie: [
    { say: "I don't read your post. But if I did, I'd say ring your sister.", re: [
      ['I have a sister?', "You've got two. One's got lovely handwriting.", 5],
      ['Stop steaming open my letters.', "It's called quality control.", -2],
      ["What's next door getting?", "I couldn't possibly say. It vibrates, though.", 8, { mood: 'smug' }]] },
    { say: "Dogs I can do. It's the geese. Nobody trains you for the geese.", re: [
      ['What happened?', "I lost a parcel and a friend. Same goose.", 6],
      ['Fight the goose.', "You sound like my dad. My dad lost, too.", 5],
      ["I worry about geese as well.", "FINALLY. Somebody who reads the news.", 9, { trait: 'worrier' }]] },
    { say: "One of these is ticking. It's probably nothing. Who wants it?", re: [
      ['Give it to Karen.', "Already did. She signed for it.", 7],
      ['Me! I feel lucky.', "It's an alarm clock. You won an alarm clock. Well done.", 8, { trait: 'chancer', mood: 'lucky' }],
      ['Throw it in the hedge.', "You've got the makings of a postie.", 5]] },
    { say: "Somebody on this street gets a parcel every day. Every single day. It's always the same size and it's always warm.", re: [
      ['Who is it?', "I'll say this: she's got a clipboard.", 8, { mood: 'smug' }],
      ["Maybe it's bread.", "Bread doesn't growl.", 6],
      ["Don't tell me.", "Respect. I'll tell Gary instead.", 4]] },
  ],
  brad: [
    { say: "Bro. BRO. Who are you? No wait, don't tell me. ...Steve.", re: [
      ['Yes. I am Steve.', "I KNEW IT. Steve! Classic Steve.", 8],
      ['It is my house, Brad.', "And you've done so much with it, Steve.", 4],
      ['How much do you bench?', "The whole bench, bro. People on it. Nobody's hurt.", 8, { trait: 'gym' }]] },
    { say: "I've never told anyone this, bro. I can't read clocks.", re: [
      ['The little one is hours.', "There's a LITTLE one?", 6],
      ['Same.', "So when do WE leave, bro? Nobody leaves. Ever.", 8],
      ['That explains a lot.', "Thanks, bro. Time is heavy.", 4]] },
    { say: "Do you think a whale knows it's big, bro?", re: [
      ['It must suspect.', "That's the saddest thing I ever heard. Hold me.", 7],
      ['Compared to what?', "...Bro. I need to lie down on the dip.", 6],
      ['Are you crying?', "It's SWEAT. From my EYES. They work out.", 5]] },
    { say: "Bro, true story, I'm not even invited to this party. Or any party. I just follow the music.", re: [
      ['That is genius.', "Thanks, Steve. Nineteen years, never paid for a crisp.", 8],
      ['Leave, Brad.', "Can't, bro. I've grown attached. To you. And the dip.", 4],
      ['Teach me your ways.', "Rule one: always carry a bag of ice. Nobody questions a man with ice.", 10, { trait: 'party' }]] },
  ],
  linda: [
    { say: "You remind me of my fourth husband. Not his face. His situation.", re: [
      ['What happened to him?', "Nothing proven, darling.", 7],
      ['I will take that as a compliment.', "You do that. He took it as a warning.", 5],
      ['Are you looking for a fifth?', "Sixth. Keep up. And yes. Turn around.", 8, { r: 4 }]] },
    { say: "I had that tooth this morning. It'll turn up. They always turn up.", re: [
      ['Check the dip.', "Ooh! There's two in here. I'm up one!", 7],
      ['Was it yours?', "It is NOW.", 5],
      ['I love you, Aunt Linda.', "They all do, about this time of night.", 6]] },
    { say: "Feel that. Go on. That's a man-made hip, that is. Italian.", re: [
      ['Very smooth.', "It comes out! Hold my drink.", 5],
      ['I would rather not.', "That's what the customs fella said.", 1],
      ["Does it dance?", "It dances better than the one God gave me.", 8, { trait: 'party' }]] },
    { say: "I've written a book about my husbands. My lawyer says I can't publish it till they're all dead. Three to go.", re: [
      ["What's it called?", "'He Had It Coming, Volumes One to Five.'", 8],
      ['Am I in it?', "Not yet, darling. There's still time.", 7, { r: 2 }],
      ['Can I read it?', "Only in my bedroom. It's a very rare edition.", 9, { trait: 'romantic', r: 3 }]] },
  ],
  magnus: [
    { say: "You're hearing the gaps between the songs, yes? That's me. That's my work.", re: [
      ['I have never been so moved.', "Please don't clap. Applause is mainstream.", 6],
      ['It is just quiet.', "And yet you had to SAY something. It's powerful.", 2],
      ['The silence was slightly flat.', "...You heard it. Nobody ever HEARD it. Who ARE you?", 11, { trait: 'artist' }]] },
    { say: "I only have one shoe on. Ask me why.", re: [
      ['Why?', "No. You asked too fast.", 2],
      ['I will not.', "Good. GOOD. You understand me.", 7],
      ['You lost the other one.', "It's on loan. To a gallery. Under a sofa.", 5]] },
    { say: "My last album was pressed on cheese. You had to be there. Quickly.", re: [
      ['What did it sound like?', "Soft at first. Then it got strong.", 7],
      ['Any left?', "The B-side. It's mostly rind.", 5],
      ["It's a fad. Vinyl was better.", "On CRACKERS, perhaps.", 3]] },
    { say: "I sampled your doorbell. It's on my new album. It's the whole album.", re: [
      ['I want royalties.', "Of course. In exposure. And a lanyard.", 5],
      ['Play it to me.', "*presses doorbell, eyes closed* ...Again. Feel it.", 8],
      ['The doorbell is flat.', "...That's why it WORKS. You understand. Collab?", 11, { trait: 'artist' }]] },
  ],
  cop: [
    { say: "I'm going to need to see some identification. For that sausage roll.", re: [
      ['It has no name, officer.', "A John Dough. I see this too often.", 8],
      ['Take it.', "That's bribery. It's working. Carry on.", 7],
      ['Am I being detained?', "Emotionally, aren't we all.", 4],
      ["I'll split it with you.", "Partner. I've always wanted to call somebody partner.", 11, { trait: 'glutton' }]] },
    { say: "I've lost my handcuffs, my hat and, between us, the car.", re: [
      ['What colour is the car?', "Car colour. It's got a hat on it as well.", 6],
      ['I saw Dave driving something.', "That was a wheelie bin. He had the right of way.", 8],
      ["You're doing great.", "Nobody's ever said that on purpose.", 7]] },
    { say: "I'm doing a crackdown on hedges. People keep sleeping in them. Mainly the one.", re: [
      ["Dave's harmless.", "Dave's harmless. Dave's also in MY hedge now. Since Tuesday.", 7],
      ['Arrest the hedge.', "I tried. It's got a good lawyer. Nana Joan.", 8],
      ['Can I help?', "Deputy. You're a deputy now. I've no badge, take this biscuit.", 10, { trait: 'glutton' }]] },
    { say: "Between you and me, I failed the exam. Three times. They let me in because I brought a cake.", re: [
      ['What sort of cake?', "Lemon drizzle. It was very good drizzle. That's policing.", 8],
      ['That is terrifying.', "Isn't it! I've got a gun now. It's a water pistol. They don't know.", 6],
      ["I'd have let you in too.", "*sniffs* ...You'd make a good sergeant.", 10, { trait: 'chancer' }]] },
  ],
  sheila: [
    { say: "You've a face like a dropped pie. Come on. Out with it.", re: [
      ['I have made some mistakes.', "We've all got a drawer full, love. Mine's alphabetical.", 7, { mood: 'catharsis' }],
      ['This is just my face.', "Then God had a busy day. It'll grow on somebody.", 5],
      ['You should see the other pie.', "HA! Right. You can stay.", 8]] },
    { say: "I've barred eleven people this week. Nine of them were Dave.", re: [
      ['How does he keep getting in?', "Moustaches. I let him, some of them are very good.", 7],
      ['And the other two?', "Also Dave, I think. He'd brought a ladder.", 6],
      ['Am I barred?', "Not yet. Surprise me.", 5]] },
    { say: "Ask me anything, except about the badger.", re: [
      ['What about the badger?', "...He was here before the pub. That's all you're getting.", 3, { mood: 'haunted' }],
      ['Any advice?', "Never marry a man who brings his own spoon.", 7],
      ['What is in the mystery shot?', "Hope, love. And whatever was at the bottom of the hoover.", 6],
      ["What's Karen's tab like?", "Come round this side. Nobody heard this from me.", 10, { trait: 'gossip' }]] },
    { say: "Someone left a set of false teeth on the bar. Third time this month. I'm starting a collection.", re: [
      ["They're Joan's.", "They're always Joan's. She buys a pint with them. Leaves them as a deposit.", 8],
      ['Put them in a jar.', "They ARE in a jar. With the others. It's the pickled egg jar.", 7, { mood: 'ick' }],
      ['Can I see?', "...You're a strange one. Stay. Have a pint.", 9, { trait: 'shameless' }]] },
  ],
};

/** Anybody might come out with these. The {blanks} (see lines.js) change every time, and so does what they say back when there's a list. */
export const ANYONE = [
  { say: "I found {thing} in {room} this morning. It wasn't there last night.", re: [
    ['Is it mine?', ["It is now. I've touched it with my mouth.", "Do you WANT it to be yours? Think carefully."], 5],
    ['Have you asked {person}?', ["{person} just smiled at me. Slowly.", "{person} said 'keep it' and changed their locks."], 6],
    ['Burn it.', ["I tried. It hummed.", "With what money?"], 4],
    ['Maybe it found you.', ["Don't. I've got to sleep in there.", "That's what the note said!"], 7]] },
  { say: "Be honest. Do I smell of {smell}?", re: [
    ['A bit, yeah.', ["Good. It's aftershave. It was forty quid.", "Thank you. Everyone else just moves house."], 4],
    ['More like {smell2}.', ["That's the OTHER armpit.", "Ooh. You've got a nose on you."], 7],
    ['You smell gorgeous.', ["Say that again, but into my neck.", "I've not washed since {day}. This is all me."], 6, { r: 2 }],
    ["I can't smell anything any more.", ["That'll be the drains. Or me. We're close.", "Lucky. I'd pay for that."], 5]] },
  { say: "I had a dream about you. You were {job} and I was {thing}.", re: [
    ['Was I any good?', ["Terrible. I woke up with a complaint form.", "You were MAGNIFICENT. I've told everyone."], 7],
    ['Did I carry you?', ["Everywhere. It's the safest I've ever felt.", "You left me at {place}."], 8],
    ['Please stop dreaming about me.', ["I'll try. It's that or the one with {animal}.", "I can't. You're in there with a key."], -1],
    ['Was it a sexy dream?', ["Not until the end. Then there were forms.", "It is NOW."], 5, { r: 3 }]] },
  { say: "Never eat {food} before {place}. That's all I'm saying.", re: [
    ['What happened?', ["I'm not allowed to say until the hearing.", "Picture a hosepipe. Now picture it's sorry."], 6],
    ["I'm eating it right now.", ["Then God go with you. And a bucket.", "Give me half. I've learned nothing."], 7],
    ['Were there witnesses?', ["{num} of them. One was {job}.", "Only {person}. And they clapped."], 6],
    ['I did not need to know that.', ["Nobody did. And yet I tell everyone.", "You'll thank me on {day}."], -1]] },
  { say: "My {bit} has started making a noise.", re: [
    ['What sort of noise?', ["Like {animal}, but ashamed.", "It's mostly vowels."], 6],
    ['Let me have a listen.', ["Put your ear there. ...That's nice, actually.", "Careful. It spits."], 8, { r: 1 }],
    ['See a doctor.', ["I did. He's written a song around it.", "She put her coat on and left."], 4],
    ['Mine does that.', ["We should put them together. Start a band.", "Does yours do it when {person} walks past?"], 7]] },
  { say: "I'm thinking of becoming {job}.", re: [
    ["You'd be brilliant.", ["I've already got the hat. I've had the hat for years.", "Nobody's ever said that. I'm going to cry in {room}."], 8],
    ['Do you need training?', ["I watched half a video. The man was crying.", "I've got {thing}. How hard can it be?"], 5],
    ['Who would hire you?', ["{person} already has. Cash. No questions.", "That's what my mother said. From the witness box."], -2],
    ['Were you not sacked from that?', ["Asked to leave. By {animal}.", "Nobody could PROVE it was {thing}."], 6]] },
  { say: "{animal} followed me home on {day}. It's still there.", re: [
    ['Have you named it?', ["It told ME its name. It's Kevin.", "It's named me. I don't like it."], 8],
    ['Where does it sleep?', ["The bed. I'm in {room}.", "It doesn't. It just watches."], 6],
    ['Call somebody!', ["It's got my phone.", "I did. {person} came round and now it's got {person}."], 4],
    ['Is it single?', ["You're disgusting. It's seeing someone.", "I'll ask. It's been very lonely since the incident."], 5]] },
  { say: "Guess how many times I've been thrown out of {place}.", re: [
    ['Once?', ["Bless you. Once before BREAKFAST.", "That's just the one with {thing}."], 4],
    ['{num}?', ["...Who's been talking? Was it {person}?", "Spot on! There's a plaque!"], 9],
    ["I don't want to know.", ["Wise. The photos are worse.", "It rhymes with 'heaven'. It's seven."], 1],
    ['I was there for one of those.', ["You're the one who held my shoes!", "Then you know I was provoked. By a ham."], 7]] },
  { say: "Can I borrow {thing}? I can't tell you why.", re: [
    ['Of course.', ["You're a good person. Wear gloves when you get it back.", "And {food}. Don't look at me like that."], 9],
    ['Is it legal?', ["In the sea, yes.", "It's not ILLEGAL. Nobody's thought of it yet."], 5],
    ['You still have my last one.', ["'Have' is a strong word. It's spread out.", "It's in a better place. It's in {person}."], 3],
    ['Only if I can watch.', ["Bring a chair and a towel.", "I was hoping you'd say that."], 7, { r: 1 }]] },
  { say: "{person} says you've got {thing} in {room}. Is that true?", re: [
    ['Yes. Want to see it?', ["I've never wanted anything more.", "I've brought my good torch."], 8],
    ['No comment.', ["That's a yes. I can hear it clanking.", "That's what {person2} said, and look at them now."], 3],
    ["It's just resting.", ["Aren't we all.", "I'll keep my voice down."], 6],
    ["{person}'s a liar.", ["Yes, but a good one. I had it on a T-shirt.", "That's what I said! Then I had {food} and forgave them."], 5]] },
  { say: "I only get undressed for two things. Baths and {animal}.", re: [
    ['Why that?', ["They respect you more.", "You've never been chased, have you?"], 5],
    ['Not for love?', ["I keep my vest on for love. I'm not an animal.", "Love can work around a cardigan."], 6, { r: 2 }],
    ['When was the last bath?', ["What year did the trams stop?", "It's booked in. {day}. Weather permitting."], 4],
    ['Same.', ["I KNEW it. I can always tell.", "We should holiday together."], 8]] },
  { say: "I've got {num} {day}s left to live. Or {food} to pick up. I can't read this note.", re: [
    ["Let me see. ...It's a receipt.", ["Oh thank God. I've given all my spoons away.", "For WHAT? Don't read it out."], 7],
    ['Better do both.', ["That's the plan. I'll eat it on the way out.", "Sensible. I'll wear something for either."], 6],
    ['Can I have your telly?', ["Get in line behind {person}.", "You can have it now. It only shows the one man."], 4],
    ['Come here, you.', ["Mind my {bit}.", "You're warm. Like a bin in August."], 8]] },
  { say: "What would you do if you found {person} naked in {room}?", re: [
    ['Again?', ["So it's not just me! There's a RASH of it!", "We should get a bell put on them."], 8],
    ['Offer them a towel.', ["You're a better host than me. I offered {food}.", "They won't take it. They like the breeze."], 6],
    ['Join in.', ["Put that on the calendar for {day}.", "That explains the footprints."], 6, { r: 1 }],
    ['Why? What have you heard?', ["Nothing. Check your {room}.", "It's a hypothetical. It's a hypothetical and it's cold."], 5]] },
  { say: "I'm never going back to {place}. They've got my photo up.", re: [
    ['What did you do?', ["I'd like to say nothing. I'd like to say 'trousers'.", "Let's just say {food} isn't a hat."], 6],
    ['Is it a nice photo?', ["It's my best side! I'm asking for a copy!", "I'm mid-sneeze and holding {thing}."], 7],
    ["They've got mine up too.", ["Are you the one with {animal}? I'm a FAN.", "We look good together. Like a wedding."], 9],
    ['Good. You scare people.', ["Only on {day}s.", "That's the {bit}. It's not my fault."], -2]] },
];

/** Their own first (mostly), then the ones anybody might say, then round again from whatever was longest ago. */
const next = (own, anyone, textOf) => {
  const left = (l) => l.some(c => !heard(textOf(c)));
  return fresh(left(own) && Math.random() < 0.6 ? own : left(anyone) ? anyone : [...own, ...anyone], textOf);
};
/** Something for them to start with: one of their own, or one anybody might say. Never one you've just had. */
export function nextConvo(id, name = '') {
  const slots = {}, f = (s) => fill(s, slots, name);
  const c = next(CONVOS[id] || [], ANYONE, c => c.say);
  return { say: f(c.say), re: c.re.map(([say, back, ...rest]) => [f(say), f(Array.isArray(back) ? back[Math.floor(Math.random() * back.length)] : back), ...rest]) };
}

/** Overheard: guests talking to each other, taking turns. `who` = only these two, in that order. */
export const CHATS = [
  { who: ['karen', 'dave'], say: ["You owe me a gnome, David.", "He came with me willingly, Karen.", "He was CEMENTED."] },
  { who: ['dave', 'karen'], say: ["You've got kind eyes, Karen. Both of them.", "Are you trying to borrow money?", "...A bit, yeah."] },
  { who: ['gary', 'karen'], say: ["Your gate's squeaking.", "Your WIFE's squeaking, Gary.", "That's fair."] },
  { who: ['jen', 'gary'], say: ["Feel my calf. Feel it!", "Jen, I'm eating.", "It's LIKE eating. It's pure protein."] },
  { who: ['pickles', 'dave'], say: ["I knew your grandfather.", "What was he like?", "Upside down, mostly. In hedges."] },
  { who: ['linda', 'pickles'], say: ["Are you married, handsome?", "Four times. All to the same lady. She kept forgetting.", "I can work with that."] },
  { who: ['brad', 'magnus'], say: ["Play something I know, bro!", "What do you know?", "...The doorbell."] },
  { who: ['cop', 'dave'], say: ["Sir, is this your vehicle?", "That's a sofa, officer.", "And how fast were you going?"] },
  { who: ['joan', 'kyle'], say: ["YOU.", "Nana Joan, I swear I didn't—", "I've still got the trolley, Kyle."] },
  { who: ['kyle', 'joan'], say: ["Sorry about the scooter thing.", "Twenty quid and we're square.", "I've got four.", "Four it is. And the scooter."] },
  { who: ['tash', 'karen'], say: ["Karen! Say hi to my followers!", "Delete that.", "She's camera shy, guys. And a bit rude."] },
  { who: ['tash', 'derek'], say: ["Ooh, can I film you finding treasure?", "Could be a while.", "How long?", "Thirty-eight years so far."] },
  { who: ['bob', 'dave'], say: ["David. We missed you on Sunday.", "I was there, Vicar. Under the pew.", "...That explains the snoring in the sermon."] },
  { who: ['bob', 'joan'], say: ["Morning, Joan. Off to the bookies?", "Off to the library, Vicar.", "...The bookies.", "The bookies."] },
  { who: ['roxy', 'dave'], say: ["Dave. How many grapes is it today?", "None! ...In the nose.", "Right. Don't tell me. I'm off duty."] },
  { who: ['derek', 'gary'], say: ["Can I sweep your lawn?", "If you leave one hole, Derek, ONE HOLE—", "It'll be one hole. A big one."] },
  { who: ['kyle', 'jen'], say: ["Race you!", "You're on a SCOOTER, Kyle.", "...Race you though?"] },
  { who: ['ted', 'gary'], say: ["Who did your lawn, Gary?", "I did.", "*sucks teeth* ...Right. Right. I'm not saying anything."] },
  { who: ['mags', 'terry'], say: ["I see a tall, dark stranger in your future, Terry.", "That's my reflection, Mags.", "...Then I see a lot of you."] },
  { who: ['terry', 'mags'], say: ["Mags. Will I ever find love?", "Yes, Terry.", "When?", "Thursday. Bring scones."] },
  { who: ['wendy', 'karen'], say: ["Say hello to Baby, Karen!", "That is a FERRET.", "He can hear you, Karen."] },
  { who: ['ted', 'derek'], say: ["Found anything good, Derek?", "Your spirit level. From 1998.", "That's where it went!"] },
  { who: ['wendy', 'roxy'], say: ["Roxy, is it normal for Baby to eat a whole sock?", "Is Baby a baby or a ferret today?", "...Ferret.", "Then yes."] },
  { who: ['terry', 'dave'], say: ["Dave. You're in my hedge again.", "Terry. I love you, man.", "I know, Dave. Come on. Up you get."] },
  { say: ["Do you come here often?", "I live here.", "Do you?", "...No."] },
  { say: ["My doctor says I've got to cut down.", "On what?", "She just pointed at all of me."] },
  { say: ["Whose baby is that?", "That's a ham.", "It's got your nose."] },
  { say: ["I've started meditating.", "What's it like?", "Sleeping, but you're annoyed."] },
  { say: ["Smell this.", "No.", "It's getting worse though.", "...Go on, then."] },
  { say: ["I think my house is haunted.", "How do you know?", "Somebody's been doing the washing up."] },
  { say: ["I've got a date tomorrow.", "Who with?", "The council. But I'm wearing the good shirt."] },
  { say: ["Can you keep a secret?", "Absolutely not.", "Good. I need this one to get around."] },
  { say: ["I nearly drowned once.", "In the sea?", "In a soup. It was a big soup."] },
  { say: ["What do you do for a living?", "I'm between jobs.", "Which ones?", "School and death."] },
  { say: ["Is it me, or is it hot?", "It's you. You're on the radiator.", "I thought you were holding my hand."] },
  { say: ["I've stopped drinking.", "That's a pint.", "I've stopped for NOW. I'm talking to you."] },
  { say: ["My ex is here.", "Which one?", "The lamp. Long story."] },
  { say: ["Have you lost weight?", "No, I've lost my coat.", "Was it a big coat?", "It was load-bearing."] },
  { say: ["What's that in your pocket?", "{food}.", "Since when?", "{day}."] },
  { say: ["I got stuck in {room} for {num} hours.", "How did you get out?", "I'm not sure I did."] },
  { say: ["Is that {animal}?", "That's my mother.", "Does she bite?", "She's retired."] },
  { say: ["I used to be {job}.", "What happened?", "{thing} happened."] },
  { say: ["My {bit} hurts when I laugh.", "Then you're safe here."] },
  { say: ["I swapped my car for {thing}.", "Was it a good car?", "It was YOUR car."] },
  { say: ["Who invited {person}?", "Nobody. They come up through the floor."] },
  { say: ["You smell of {smell}.", "Thank you.", "It wasn't...", "THANK you."] },
  { say: ["I'm seeing {job} now.", "Is it serious?", "There's a restraining order each."] },
  { say: ["Do you want {food}?", "Is it fresh?", "It's warm."] },
  { say: ["I was conceived in {place}.", "So was I!", "...What was your dad's name?"] },
  { say: ["I paid {num} quid for {thing}.", "You were robbed.", "No, that was after."] },
  { say: ["{person} kissed me at {place}.", "On the lips?", "On the {bit}. I'd asked for directions."] },
  { say: ["I've got {animal} in the bath.", "Why?", "It got there first."] },
];
export function nextChat(a, b, names) {
  const own = CHATS.filter(c => c.who && c.who[0] === a && c.who[1] === b), anyone = CHATS.filter(c => !c.who), slots = {};
  return next(own, anyone, c => c.say[0]).say.map(l => fill(l, slots, names));
}

/** Two avatars take turns saying these. Returns how long it takes (ms). ok() = are they both still there? */
export function exchange(a, b, lines, ok) {
  let t = 0;
  lines.forEach((l, i) => { setTimeout(() => ok() && (i % 2 ? b : a).showBubble(l, 3500, true), t); t += 1700 + l.length * 45; });
  return t + 1500;
}

/** Thoughts that fit the moment. `s`: { hour, money, due, dark, job, mess, home, done, moods: [ids], party, farm } */
export const SITUATIONS = [
  { when: s => s.dark, says: ["The dark hides the stains. Romantic.", 'I can hear the fridge dying.', "I'm not in debt, I'm camping.", "Who needs electricity? Cavemen didn't. They're all dead, but still."] },
  { when: s => s.due > 0 && !s.dark, says: ["If I don't open the bill, it isn't real.", 'The mailbox is looking at me.', "They can't cut me off. I've got a jar of candles and an attitude."] },
  { when: s => s.money < 50, says: ['I checked the sofa for change. I found a smaller sofa.', "I'm not poor, I'm exclusive. Nobody can afford me. Including me.", "My wallet is just a leather memory.", 'Is ketchup a soup? Asking for dinner.'] },
  { when: s => s.money > 5000, says: ["Money doesn't buy happiness. It does buy a second toilet, though.", "I'm rich enough to be eccentric now. Before, it was just 'odd'.", 'I should invest. In cheese.', "I've started saying 'summer' like it's a verb."] },
  { when: s => s.hour >= 1 && s.hour < 5, says: ["Nothing good happens at this hour. I'm living proof.", "That noise is the house settling. It's settling for less.", 'Three in the morning: when every mistake I ever made does a little parade.', "If I sleep NOW I get four hours. If I sleep NOW, three fifty-nine."] },
  { when: s => s.hour >= 6 && s.hour < 9, says: ["Morning. I'd like to return it.", "My eyes are open but nobody's home.", 'Birds. Screaming for sex at 6 AM. Have some class.', 'Today will be different. Lol. Anyway.'] },
  { when: s => s.hour >= 17 && s.hour < 19, says: ['Is it wine o\'clock? My watch says yes. I drew on the watch.', "I've achieved nothing today, and I did it beautifully."] },
  { when: s => !s.job && s.money < 1500, says: ["I'm not unemployed, I'm pre-famous.", 'Get a job, they said. In this bathrobe?', "I'd work, but I've got this whole lying down thing going on."] },
  { when: s => s.home && s.mess > 8, says: ['There might be a person under that pile. Hello?', "I think that bag just breathed.", "It's not a dump. Dumps have opening hours.", 'One of these stains has started a family.'] },
  { when: s => s.home && s.done, says: ["Look at this place. I barely recognise it. I've been sleeping in the wrong room.", 'I can see the floor! Hello, floor. You were brown all along.', "It's so clean I'm scared to fart."] },
  { when: s => s.moods.includes('hungover'), says: ['Who put this much LIGHT in the day?', "My hair hurts. My TEETH hurt. Somebody else's teeth hurt.", "I can hear my own eyelids."] },
  { when: s => s.moods.includes('tipsy') || s.moods.includes('hammered'), says: ['I should text my ex. ALL of them. One group.', "I'm an amazing dancer. The walls keep clapping.", "The floor's very friendly tonight."] },
  { when: s => s.moods.includes('loved') || s.moods.includes('glow'), says: ["I'm somebody's type. They've made a terrible mistake.", "I'd hum, but I don't want to look smug. *hums*", 'I think I left a sock there. And my dignity. Worth it.'] },
  { when: s => s.moods.includes('slapped') || s.moods.includes('insulted'), says: ["'Your MUM' ... no. 'Your FACE' ... no. Give me an hour.", "I'm above all this. I'm going to key something."] },
  { when: s => s.moods.includes('peed'), says: ["It's a warm day. That's all that is.", "Walk normally. Normally. That's not normal."] },
  { when: s => s.party, says: ["Who ARE these people?", 'Somebody has put a fish in the stereo.', "I'm hiding in plain sight. Nobody can find the host if the host doesn't know either."] },
];
export const situational = (s) => SITUATIONS.filter(x => x.when(s)).flatMap(x => x.says);
