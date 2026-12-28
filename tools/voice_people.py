"""Wheelie City: who people are when they open their mouths.

Each kind of person has a voice, a pace, and their own way of putting things. In the game someone who has to say
"Watch it!" says what *they* would say instead (voice.js picks a line of theirs from the same kind: MOODS).
key: voice (Kokoro), speed (how fast they talk), rate (played a little lower or higher: a bigger or smaller person),
sex, where (how common they are: a number for everywhere, or per city), say {kind of moment: [lines]}
"""
PEOPLE = {
    'dude': dict(voice='am_puck', speed=0.92, rate=0.97, sex='m', where=dict(_=1, la=2.4, miami=1.5, vegas=1, van=1.4, nyc=0.4), say=dict(
        chat=["Duuude. That bike is sick.", "I'm like, ninety percent sure I left the stove on.", "You ever just look at the sky, man?", "No rush, no rush. Tacos aren't going anywhere.", "I had the weirdest dream. You were there. Kinda.", "Time's not even real, bro.", "Smells like good waves today.", "I'd get a job, but, like, when?"],
        reply=["Yeah, totally.", "Whoa. Deep.", "For sure, for sure.", "Haha, no way."],
        dodge=["Whoa, easy, man!", "Dude! Feet!", "Bro, I was walking here. Kinda.", "Gnarly!"], hurt=["Ow, bro! Not cool!", "Dude, my hip!", "Aw, man. My burrito!"],
        curse=["That was super uncool, man!", "Bad vibes, dude! Bad vibes!", "I'm gonna feel that tomorrow!"], scream=["Nope, nope, nope!", "Dude, run!", "This is so not chill!"],
        drive=["Hey, share the road, brother!", "Easy, speed racer!", "What's the hurry, man?", "Not cool, wheelie guy!"], crash=["My van! I live in this!", "Aw man, that's gonna be expensive.", "Dude! You bent it!"],
        close=["Hey, uh, bubble, man. My bubble.", "Do we know each other? We might.", "You're standing really close, dude."], start=["Aw, man. Okay. Let's do this.", "You're harshing my whole day!"], quit=["Peace! Peace!", "I'm a pacifist, dude!"],
        greet=["Hey, welcome in, man.", "What's up? Take your time.", "Yo. Need anything, just, like, ask."], rob=["Take it, bro! It's just stuff!", "Whoa, okay, it's all yours."], witness=["Whoa, did that just happen?", "Dude is wrecked!", "That looked so bad."])),
    'grump': dict(voice='am_adam', speed=0.9, rate=0.9, sex='m', where=dict(_=1.1, nyc=1.6), say=dict(
        chat=["Everything costs twelve dollars now. Everything.", "In my day this was a parking lot. A good one.", "My knee says rain.", "Nobody fixes anything anymore.", "Kids and their electric whatevers.", "I've been up since four. For nothing.", "Don't get me started on the parking.", "They changed the coffee. I can tell."],
        reply=["Hmph.", "Don't I know it.", "That's what's wrong with this country.", "If you say so."],
        dodge=["Hey! I'm walking here!", "Use the road, you hooligan!", "I've got a bad hip, you maniac!", "Slow that thing down!"], hurt=["My back! My good back!", "Ah! You little punk!", "I just had that knee done!"],
        curse=["I'll have your license for that!", "You're paying for these trousers!", "Fifty years I walk this street!"], scream=["Every time I leave the house!", "Out of my way! Move!", "I knew it! I knew it!"],
        drive=["Get a car like a normal person!", "Two wheels on the ground, clown!", "Where'd you get your license, a cereal box?", "Move it, hot shot!", "I'm not getting any younger back here!"], crash=["I had one payment left!", "Thirty years without a scratch!", "You're gonna pay for that, pal!"],
        close=["What? What do you want?", "I'm not buying anything.", "Personal space. Look it up."], start=["I was a boxer, you know!", "All right, tough guy. Hold my hat."], quit=["All right! My heart, my heart!", "Enough! I'm too old for this!"],
        greet=["You buying or just looking?", "Yeah? What do you need?", "Wipe your feet."], rob=["Take it. There's nothing in there anyway.", "Third time this year. Unbelievable."], witness=["Serves him right.", "See? That's what happens.", "What did I say? What did I say?"])),
    'tough': dict(voice='am_fenrir', speed=1.08, rate=0.95, sex='m', where=dict(_=1, nyc=2.2, vegas=1.3), say=dict(
        chat=["So I says to the guy, do I look like a bank?", "Fuhgeddaboudit. It's done.", "Yeah, I know a guy. I always know a guy.", "Best slice in the city, right there. Don't argue.", "He owes me two hundred bucks. Two hundred!", "I ain't mad. This is just my face.", "You see that game? What a disgrace.", "Nice bike. Be a shame if I had one too."],
        reply=["You're kiddin' me.", "That's what I'm sayin'!", "Ay, tell me about it.", "Get outta here."],
        dodge=["Ay! Watch where you're going!", "You got eyes? Use 'em!", "You almost clipped me, pal!", "Do that again. I dare you."], hurt=["Oh, you're dead!", "Ay! My leg!", "You just made a big mistake!"],
        curse=["I know your face now, pal!", "Come back and do that slower!", "You're lucky I'm down here!"], scream=["Everybody out! Go, go!", "Get outta the way!", "He's crazy! Move!"],
        drive=["Hey! I got places to be, pal!", "What are you, in the circus?", "Get that toy outta here!", "Move, before I move you!", "Nice wheelie. Now beat it!"], crash=["My car! Are you kidding me?!", "You got insurance? You better have insurance!", "That's custom paint, you animal!"],
        close=["You lost, pal?", "You got something to say, say it.", "Back it up. Now."], start=["Oh, now we're talkin'!", "Wrong neighborhood, pal!"], quit=["All right, all right, you win!", "Okay! You made your point!"],
        greet=["Hey, how ya doin'? Come in.", "What can I do for ya, boss?", "Anything you want, you let me know."], rob=["You know who owns this place?", "Fine. Take it. We'll be seeing you."], witness=["Ooh! That's gotta hurt!", "Did you see that? Unbelievable.", "I didn't see nothin'."])),
    'bro': dict(voice='am_liam', speed=1.14, rate=1.0, sex='m', where=dict(_=1, vegas=1.8, miami=1.6, la=1.3), say=dict(
        chat=["Bro. Leg day. I can't feel anything.", "We are going so hard tonight!", "Let's gooo!", "That thing pulls wheelies? Send it!", "I'm on, like, four energy drinks.", "Bro, I put it all on red. All of it.", "Is there protein in that?", "Best weekend of my life. Again."],
        reply=["Let's go!", "Bro, same!", "No shot!", "That's huge, bro."],
        dodge=["Bro! What the heck!", "Yo, watch the shoes!", "Sheesh! Close one!", "Not the new kicks!"], hurt=["Ow! My quads!", "Bro! Why?!", "My arm! It's arm day tomorrow!"],
        curse=["You wanna go, bro?!", "I lift, you know!", "Not cool, bro! Not cool!"], scream=["Yo, yo, yo! Run!", "Nah, I'm out!", "Bro, go! Go!"],
        drive=["Okay, that was sick. But move!", "Send it somewhere else, bro!", "Yo, green light! Let's go!", "Bro thinks he's in a movie!"], crash=["Bro! It's a lease!", "My rims! My rims!", "Dude, it's my dad's!"],
        close=["Uh, what's up, bro?", "You good, bro? You're kinda close.", "Do you even know me?"], start=["Let's go, bro! Right now!", "Oh, it's on!"], quit=["Okay! Okay! You're strong!", "Time out! Time out, bro!"],
        greet=["What's up, what's up! Welcome in!", "Yo! Let me know if you need anything!", "Hey, big sale today, let's go!"], rob=["Bro, chill! Take it!", "I just started here, bro!"], witness=["Ohhh! Did you see that?!", "Somebody tell me they filmed that!", "Bro got sent!"])),
    'posh': dict(voice='bm_george', speed=1.0, rate=0.98, sex='m', where=dict(_=0.5, nyc=0.8, van=0.7, vegas=0.6), say=dict(
        chat=["One simply can't get a decent cup of tea here.", "Rather warm for a waistcoat, isn't it?", "I'm told it's charming once you get used to it.", "Splendid. Absolutely splendid.", "I did ask for sparkling.", "The architecture is, well. It's certainly tall.", "Is that a motorbicycle? How thrilling.", "I shall write a letter. A stern one."],
        reply=["Quite.", "You don't say.", "How perfectly dreadful.", "I couldn't agree more."],
        dodge=["I say! Steady on!", "Good heavens!", "This is a pavement, sir!", "Mind the shoes, they're suede!"], hurt=["Ow! How very dare you!", "My word, that hurt!", "Not the good suit!"],
        curse=["You, sir, are a menace!", "My solicitor will hear of this!", "Utterly barbaric!"], scream=["Good lord! Run!", "This is most alarming!", "Would somebody ring the police!"],
        drive=["Both wheels, if you please!", "What an absolute lunatic!", "After you, apparently!", "Do get a move on!"], crash=["That's a classic, you oaf!", "Do you have any idea what this costs?", "Oh, marvelous. Just marvelous."],
        close=["May I help you?", "I don't believe we've been introduced.", "One pace back, if you'd be so kind."], start=["Very well. Queensberry rules!", "I boxed at school, I'll have you know!"], quit=["I yield! I yield!", "All right, you've made your point!"],
        greet=["Good day. Do come in.", "Might I be of assistance?", "Do have a browse."], rob=["Take it, and good day to you!", "There's really no need for that!"], witness=["Oh, that was rather nasty.", "Good grief. Is he all right?", "One doesn't see that every day."])),
    'nerves': dict(voice='am_eric', speed=1.12, rate=1.05, sex='m', where=1, say=dict(
        chat=["Did I lock the door? I locked the door. Did I?", "Okay. Okay. It's fine. Everything's fine.", "I read that pigeons can recognize faces.", "Is that cloud normal? That doesn't look normal.", "I have eleven alarms and I was still late.", "Statistically, this corner is not great.", "Do I look pale? I feel pale.", "Sorry. Sorry. Was I in your way? Sorry."],
        reply=["Oh no. Really?", "That's exactly what I was worried about.", "Should we go? I feel like we should go.", "Okay, wow. Okay."],
        dodge=["Oh god, oh god, oh god!", "Sorry! Wait, why am I sorry?", "I knew this would happen!", "Please don't!"], hurt=["Ow! I'm allergic to pain!", "Is it broken? It feels broken!", "I need to sit down. I am sitting down."],
        curse=["That's, that's really illegal!", "I'm telling everyone about this!", "My therapist is going to hear about you!"], scream=["This is it! This is how it ends!", "Not again! Not again!", "Run! Why am I narrating? Run!"],
        drive=["Please pick a lane! Any lane!", "Are you allowed to do that?!", "I can't watch! I'm driving, I have to watch!", "Oh no, he's doing a wheelie."], crash=["I only just passed my test!", "Oh no. My premiums!", "Is that smoke? Is it going to explode?"],
        close=["Hi. Uh. Is this a robbery?", "Oh. You're very near. Hello.", "I don't have any money. I have gum."], start=["I'm warning you, I'm very stressed!", "Okay! Okay! I took one class!"], quit=["I'm done! I was done before we started!", "Please! I bruise so easily!"],
        greet=["Oh! Hi! You scared me.", "Hello! Sorry about the mess. There's no mess.", "Welcome! Was that too loud?"], rob=["Take everything! Do you want my watch?", "They showed us a video about this! Okay! Okay!"], witness=["Oh no. Oh no no no.", "I'm going to have dreams about that.", "Is he moving? Please say he's moving."])),
    'gossip': dict(voice='af_bella', speed=1.16, rate=1.02, sex='f', where=dict(_=1.1, miami=1.7, la=1.5), say=dict(
        chat=["Okay, so you did not hear this from me.", "And then she wore white. To the wedding!", "I'm not one to talk, but, oh my gosh.", "He said what? He said what?!", "She got the dog in the divorce. The dog!", "Wait, wait, start again, from the beginning.", "I have the best news. It's terrible.", "Those shoes. With that jacket. I can't."],
        reply=["Shut up! No!", "Oh my gosh, I knew it!", "And then what?", "I am obsessed with this."],
        dodge=["Excuse me! Rude!", "Um, hello? People?!", "Oh my gosh, my coffee!", "Did you see what he just did?!"], hurt=["Ow! Are you serious?!", "My nails! My leg! My nails!", "I'm so posting this!"],
        curse=["I got that on video, by the way!", "Everyone is going to hear about this!", "You are so blocked!"], scream=["Oh my gosh, oh my gosh, run!", "Somebody do something!", "I can't even!"],
        drive=["Oh, he did not just do that!", "Hello! It's green!", "Is this guy for real?", "Honey, nobody's impressed!", "I'm on the phone, move!"], crash=["My car! I just got it washed!", "Oh, you are so paying for that!", "Hold on, I gotta call you back!"],
        close=["Um, can I help you?", "Do I follow you? Do you follow me?", "Okay, that's a little close, hon."], start=["Hold my earrings!", "Oh, it is so on!"], quit=["Okay! Not the hair!", "Stop! I'm done! I'm done!"],
        greet=["Hi! Oh my gosh, I love your outfit!", "Welcome in, hon! Let me know what you need!", "Hey you! Everything's on sale, kind of!"], rob=["Take it! Just don't touch the hair!", "Oh my gosh, this is actually happening!"], witness=["Oh my gosh, did you see that?!", "I have to call literally everyone.", "Is that blood? That's blood."])),
    'sunny': dict(voice='af_heart', speed=1.03, rate=1.03, sex='f', where=dict(_=1.1, van=1.8), say=dict(
        chat=["What a beautiful day, honestly.", "I made banana bread. Too much banana bread.", "Hi! I love your bike!", "You know what? I think it's going to be a good one.", "Did you see that dog? His name's Kevin.", "I'm trying to say yes to more things.", "Drink some water today, okay?", "Look at that light on the buildings!"],
        reply=["Aw, I love that.", "Oh, that's wonderful!", "You've got this.", "Ha! That's so you."],
        dodge=["Oh! Careful, sweetie!", "Whoops! Close one!", "Hey, helmet's good, sidewalk's bad!", "Goodness!"], hurt=["Ow, ow, ow! That really hurt!", "Oh no, my ankle!", "Hey! I was being nice!"],
        curse=["You should say sorry for that!", "I am very disappointed in you!", "That was a not nice thing to do!"], scream=["Everybody, this way! Quick!", "Oh my goodness, run!", "Is everyone okay?!"],
        drive=["Please be careful!", "Your mother worries about you!", "Okay, impressive, but no!", "Green means go, friend!"], crash=["Oh no! Are you hurt?", "It's okay. It's okay. It's not okay!", "My poor little car!"],
        close=["Hi there! Do you need a hug?", "Oh, hello! Are you lost?", "Hey, a little space, please?"], start=["I didn't want to do this!", "You asked for it, mister!"], quit=["Okay, okay! Let's use our words!", "Please stop! I'm sorry!"],
        greet=["Hi there! So happy you came in!", "Welcome! Can I help you find something?", "Hello, hello! Lovely to see you!"], rob=["Take it. I hope you find some help.", "Okay! Please, just don't hurt anybody!"], witness=["Oh no! Is he all right?", "Somebody help him, please!", "That poor man!"])),
    'granny': dict(voice='af_kore', speed=0.84, rate=0.92, sex='f', where=dict(_=0.8, miami=1.5), say=dict(
        chat=["My grandson has one of those. He's in traction.", "I only came out for stamps.", "You're too thin. Eat something.", "Forty-one years I've lived on this block.", "They used to deliver milk, you know.", "Is it Tuesday? It feels like a Tuesday.", "I like your jacket, dear. Very shiny.", "I can still do the splits. Once."],
        reply=["Oh, you don't say, dear.", "Speak up, love.", "Well, isn't that something.", "My Harold used to say that."],
        dodge=["Slow down, young man!", "Oh, my heart!", "I'm eighty-one, you nitwit!", "Mind the cart!"], hurt=["Oh! My hip!", "You ought to be ashamed!", "Ow! Wait till I find my cane!"],
        curse=["I survived worse than you!", "Does your mother know you ride like that?", "I'm calling your grandmother!"], scream=["Lord have mercy!", "Not on bingo night!", "Help me across, somebody!"],
        drive=["Slow down, sonny!", "I've got soup in this car!", "Both wheels, dear! Both wheels!", "Honk honk, sweetheart!"], crash=["My Buick! My beautiful Buick!", "I had soup in there!", "Well, that's just wonderful, isn't it."],
        close=["Are you one of Linda's boys?", "Do you need something, dear?", "You're standing on my foot, love."], start=["I raised five boys, I'm not afraid of you!", "Come here, you little so and so!"], quit=["Enough! I need to sit down!", "All right, dear, all right!"],
        greet=["Hello, dear. Come in, come in.", "Take your time, sweetheart.", "Would you like a candy? They're free."], rob=["Shame on you! Shame!", "Take it, then. I'll pray for you."], witness=["Oh, that poor boy!", "I can't look. Tell me when it's over.", "Somebody fetch a blanket!"])),
    'dry': dict(voice='bf_emma', speed=0.97, rate=1.0, sex='f', where=dict(_=0.9, van=1.3, nyc=1.4), say=dict(
        chat=["Wow. Another motorbike. Alert the press.", "I'm having the time of my life. Can't you tell?", "Great. Wind.", "I came, I saw, I'd like to go home.", "Love this for me.", "That was a meeting that should have been silence.", "Nice wheelie. My cat's not impressed either.", "Living the dream. Somebody else's."],
        reply=["Fascinating.", "Shocking. Truly.", "Mm. Riveting.", "I'll alert the media."],
        dodge=["Oh, brilliant. Pavement bikes.", "Do you mind?", "No, no, I'll move. Clearly.", "Charming."], hurt=["Ow. Fantastic.", "Oh, lovely. A broken leg.", "Well, there goes my evening!"],
        curse=["Ten out of ten. No notes!", "I hope your tyre's flat!", "You're an absolute muppet!"], scream=["Right. Time to leave!", "Oh, perfect. Gunfire!", "Nope. Not dealing with this!"],
        drive=["Yes, very clever. Now move.", "Did you win that license in a raffle?", "Take your time. I'll just grow old.", "Is there a circus in town?"], crash=["Oh, good. A new problem.", "Wonderful. Just wonderful!", "You've parked in my door, genius!"],
        close=["Yes? Is there a queue I'm in?", "You're breathing on me. Stop.", "Can I help you? Please say no."], start=["Oh, this'll be fun.", "I've had a very long week. Try me."], quit=["Fine! You win! Have a sticker!", "All right! Point taken!"],
        greet=["Hi. Welcome. I'm thrilled.", "Let me know if you need me. Or don't.", "We're open. Apparently."], rob=["Take it. They don't pay me enough.", "Oh, good. A robbery. On a weekday."], witness=["Well. That's one way to do it.", "And that is why I walk.", "I give the landing a four."])),
    'boss': dict(voice='af_sarah', speed=1.12, rate=0.97, sex='f', where=dict(_=1, nyc=1.6), say=dict(
        chat=["No. Tell him the answer is no.", "I've got a two o'clock, a two thirty, and a headache.", "Cancel it. Cancel all of it.", "If it's not in writing, it didn't happen.", "I don't do lunch. I do deals.", "Then find me someone who can.", "I'll circle back. That means never.", "Five minutes. That's all he gets."],
        reply=["And your point is?", "Send me the numbers.", "Get to the end.", "Good. Do that."],
        dodge=["Excuse you!", "Watch where you're going!", "I will sue you so fast!", "Do you know who I am?"], hurt=["Ow! My lawyer is going to love you!", "These heels cost more than your bike!", "Somebody get my phone!"],
        curse=["I have your plate number!", "You will be hearing from my office!", "I'm going to own that bike!"], scream=["Move! Coming through!", "Out! Everybody out, now!", "Where is security?!"],
        drive=["I have a meeting! Move!", "Is this a joke to you?", "Some of us work for a living!", "Drive or get off the road!"], crash=["That's a company car!", "Name. Insurance. Now!", "You just made my list!"],
        close=["You have ten seconds.", "Do you have an appointment?", "Step back. I won't ask twice."], start=["You have no idea who you're dealing with!", "Fine. We'll do this now!"], quit=["Enough! We're done here!", "Okay! Let's negotiate!"],
        greet=["Welcome. What are you looking for?", "Hi. Let's get you sorted.", "If you need something, ask me directly."], rob=["You're on four cameras. Just so you know.", "Take it and get out!"], witness=["Somebody call an ambulance. You. Now.", "I'm not a witness. I was never here.", "Unbelievable. In broad daylight."])),
    'kid': dict(voice='af_nova', speed=1.0, rate=1.27, sex='', where=0, say=dict(
        chat=["Do a wheelie! Do a wheelie!", "Mom, can I have one of those?", "Are we there yet?", "That's the coolest bike ever!", "I can count to a hundred. Wanna hear?"], reply=["Why?", "But why?", "Can we get ice cream?"],
        dodge=["Whoa! Cool!", "Hey! Watch out!", "Aah!"], hurt=["Hey! That's not fair!"], curse=["I'm telling!", "You're a big meanie!"], scream=["Mommy!", "I wanna go home!"], close=["My mom said don't talk to strangers.", "You're weird."], witness=["Whoa! Again!", "Is he dead?"])),
}
# the police: gruffer when it's been a long day
COPS = {
    'cop': dict(voice='am_onyx', speed=1.05, rate=1.0, sex='m', say=dict(
        arrest=["Hands where I can see 'em! Nice and slow!", "On your knees, cowboy! Ride's over!", "Don't even think about it!", "You have the right to stop being an idiot!", "Off the bike! Off! Now!"],
        chase=["Rider! You are making me miss my lunch!", "There's nowhere to go, son! Give it up!", "This is not a video game! Pull over!", "I've got all night and a full tank!", "One wheel, zero sense! Stop that bike!"],
        pull=["Afternoon. You know why I'm stopping you?", "Put both wheels down and pull over!", "Nice trick! Now pull over!"], ram=["That's it, he's going in the bushes!", "Hold my coffee! I'm going in!", "Box him in! Box him in!"], ticket=["Two wheels next time. That's what they're for.", "I used to ride one of these. Slowly.", "Here's your ticket. Tell your friends."], shot=["He's not stopping! Take the shot!", "Backup! I need backup, now!", "Shots fired! Shots fired!"])),
    'copf': dict(voice='af_alloy', speed=1.08, rate=0.95, sex='f', say=dict(
        arrest=["Hands! Let me see your hands!", "Get down! I am not chasing you again!", "Game over, hot shot!", "You done? Good. Hands behind your back!", "Off the bike, now!"],
        chase=["Oh, you picked the wrong day to run!", "Pull over! I know every street in this city!", "You can't outrun a radio, sweetheart!", "Stop the bike! Last chance!", "Keep going! I love overtime!"],
        pull=["Hey, stunt show! Pull it over!", "Pull over! We need to have a talk!", "Lights are on for you, rider! Pull over!"], ram=["Move aside, I've got him!", "Taking him out! Hold on!", "Pinch him! Pinch him now!"], ticket=["Slow down. I don't want to scrape you up.", "Here's your ticket. Frame it.", "You're good. But I'm watching you."], shot=["He's armed! Take cover!", "Officer needs help! Now!", "Put it down! Put it down!"])),
}
# which kind of moment each of the game's shared lines belongs to
MOODS = {
    'dodge': ['Whoa!', 'Hey!', 'Watch it!', 'Sidewalk, buddy!', 'Seriously?!', 'Slow down!'],
    'hurt': ['Ow!!', 'What the—', 'Help!', 'Stop!', 'Somebody help!'],
    'curse': ['My LEG!!', 'Are you insane?!', "I'm calling the cops!", 'You hit me!!', 'Get back here!'],
    'scream': ['RUN!', 'Call 911!', 'Oh my god!', 'Get down!', 'Help!!', "He's got a gun!"],
    'drive': ['WATCH IT!', 'Are you KIDDING me?!', '@#$%&!!', 'Learn to ride!', '#@!% e-bikes!', 'MOVE IT!', 'Unbelievable…', 'Two wheels, zero brains!', 'Nice wheelie, IDIOT!', 'MOVE!', 'Get off the road!', 'GREEN means GO!', 'Some of us have JOBS!', '@#$%! Move it!', 'Ride on the sidewalk, genius!'],
    'crash': ['MY CAR!!', 'You @#$%&!!', "That's coming out of your pocket!", 'Are you blind?!'],
    'close': ['Can I help you?', 'Uh… hi?', 'Do I know you?', 'You need something?', 'Um, personal space?', 'Back up, man.', "Dude, you're really close.", 'Okay, step back please.', "What's your problem?", 'Seriously, back off.'],
    'start': ['You picked the wrong guy!', 'Oh, you wanna go?!', 'Big mistake!', 'Come on then!', "I'm not scared of you!", "Let's go!"],
    'quit': ["OK OK! I'm done!", 'Enough! Enough!', 'Take it easy!', "I'm out!"],
    'rob': ['Ok ok! Take it!', "Don't hurt me!", 'Here, just take it', 'Please!', "Don't shoot!", 'Take it, take it!', 'OK! OK!', 'OK! OK! Just stay calm!'],
    'witness': ['Is he OK?!', 'Ooof.', 'Did you see that?!'],
    'arrest': ["Police! Don't move!", 'Hands behind your back!', "You're under arrest!", 'Stop right there!', 'POLICE! Get on the ground!', 'Hands up! Now!'],
    'chase': ['STOP THE BIKE!', 'You’re not getting away!', 'Pull over NOW!', 'Last warning!', 'Suspect fleeing on a motorbike!', 'Give it up!'],
    'pull': ['Pull over!', 'Rider, pull over to the right!', 'Stop the bike!', 'Pull over and stop your vehicle!', 'Pull it over, now.'],
    'ram': ['Taking him out!', 'PIT, PIT, PIT!', 'Box him in!', 'Ram the bike!'], 'ticket': ['Here’s your ticket. Ride safe.', 'Slow it down out there.', 'Licence and registration… OK, you’re free to go.'],
    'shot': ['Shots fired!', 'Officer down!', 'Take him down!'],
}
