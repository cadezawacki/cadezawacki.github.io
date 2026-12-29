/* What the genie knows about culture: films, shows, books, songs, art, games, bands, brands, jobs, sports, holidays, ideas */
(function () {
  const P = { id: 'culture', qs: `
= What kind of thing
kfilm | {Is} a film? | movie cinema picture
kshow | {Is} a TV show? | television series program
kbook | {Is} a book, a poem or a play for the stage? | novel story read theater musical
ksong | {Is} a song or a piece of music? | tune melody
kart | {Is} a painting or a sculpture? | art picture statue museum
kvgame | {Is} a video game? | console computer app
kbgame | {Is} a game people play together, like a board game or a card game? | table party
kband | {Is} a band or a group of singers? | music group
kjob | {Is} a job? | work profession occupation career
ksport | {Is} a sport? | game athletes play
kday | {Is} a holiday or a day people celebrate? | celebration festival party
khist | {Is} an event or an age of history? | happened past
kfeel | {Is} a feeling? | emotion mood
ksubj | {Is} a subject taught in school? | class lesson
ktime | {Is} a span of time, or a time of the day or the year? | clock calendar period season
kdance | {Is} a dance? | dancing steps
kgenre | {Is} a kind of music? | genre style
= When it began
y1950 | {Was} around before 1950? | old history decade year
y1990 | {Was} around before 1990? | decade year
y2000 | {Was} around before 2000? | decade year new
= Films, shows and books
sequel | {Does} have sequels, or a whole series? | franchise part two follow-up
prize | {Has} won a top prize, like an Oscar, an Emmy or a Grammy? | award academy
frombook | {Is} based on a book? | novel adaptation
truestory | {Is} based on true events? | real history
sadw | {Is} sad? | cry tragic tears | fuzzy
musicalw | {Is} full of songs? | singing musical
futureset | {Is} set in the future? | science fiction sci-fi
pastset | {Is} set long ago? | history period old times
nycset | {Is} set in New York? | city manhattan
islandset | {Is} set on an island? | sea shipwreck
schoolset | {Is} set in a school? | students class teacher
animalstar | Are the main characters animals? | talking animals
girlhero | Is the main character a woman or a girl? | heroine female lead
famw | {Is} mostly about a family? | parents children home
kidhero | Is the main character a child? | boy girl young kid
royalw | Is there a king, a queen or a princess in {it}? | crown castle royal
shipin | Is there a ship or a boat in {it}? | sail sea boat pirate
dinosin | Are there dinosaurs in {it}? | dinosaur
aliensin | Are there aliens in {it}? | space creatures extraterrestrial
superw | {Is} about superheroes? | marvel dc powers
timetravel | {Does} have time travel in {it}? | past future machine
pixarw | {Was} made by Pixar? | animation studio
schoolread | Do students often have to read {it} in school? | class assigned classic
reality | {Is} a reality show, a contest or a game show? | competition quiz
= Music
rockm | {Is} rock music, or {does} play rock? | guitar rock and roll
popm | {Is} pop music, or {does} play pop? | charts hits
rapm | {Is} hip-hop or rap? | rapper beats
classicm | {Is} classical music? | orchestra symphony composer
dancefloor | Do people dance to {it}? | party club disco
fewmem | Are there only two or three of them? | duo trio members
korean | Do you link {it} with Korea? | korean seoul k-pop
= Pictures
portrait | {Does} show one person? | portrait face
= Video games
nintendog | {Is} from Nintendo? | mario console switch
shooter | Do you shoot in {it}? | guns shooting
mplayer | Do people play {it} with others over the internet? | multiplayer online
faceq | Can you see {it} on somebody's face? | look expression
blockbuild | {Does} have to do with blocks or building? | bricks stack
racingw | {Is} about racing? | race cars speed
= Games
cardg | {Is} played with cards? | deck
diceg | {Is} played with dice? | roll
boardg | {Is} played on a board? | squares pieces
wordsq | {Does} have to do with words or letters? | spelling alphabet
twop | {Is} for exactly two players? | one against one
= Brands
carmaker | {Does} make cars? | automobile
techb | {Does} make computers, phones or other electronics? | gadgets devices
socialm | {Is} social media? | posts followers friends
streams | Do people watch or listen to things on {it}? | videos streaming
shopb | {Is} a store you can walk into? | shop chain retail
clothesb | {Does} sell clothes, shoes or bags? | apparel sneakers
luxb | {Is} a luxury brand? | rich designer expensive
logoanimal | Does {its} logo show an animal? | logo picture
logoletter | Is {its} logo a letter or two? | logo initial
= Jobs
outj | {Does} work mostly outdoors? | outside weather
unifj | {Does} wear a uniform at work? | clothes
studyjob | {Does} need many years at a university? | college degree
drivej | {Does} drive or steer something for work? | vehicle driver
emergj | {Does} come when there is an emergency? | 911 rescue help
fixer | {Does} build or repair things? | fix construction
animaljob | {Does} work with animals? | pets
kidsjob | {Does} work with children? | kids
sellj | {Does} sell things to customers? | store shop
stagej | {Does} perform for an audience? | show stage
camj | {Does} use a camera at work? | photo video film
nightj | {Does} often work at night? | late shift
hospj | {Does} work in a hospital? | sick clinic
= Sports
ballsp | {Is} played with a ball? | ball
icesp | {Is} done on ice? | skating rink
teamspt | {Is} played in teams? | team
racketsp | {Does} use a racket or a paddle? | racket
clubsp | {Does} use a stick, a bat or a club? | hockey golf bat
olymp | {Is} in the Olympics? | games medal
fightsp | {Is} a fight between two people? | martial arts combat
goalsp | Do players score by getting a ball or a puck into a goal? | goal net
indoorsp | {Is} usually done indoors? | gym hall
judgedsp | {Is} scored by judges? | points marks
boardsp | Do you stand on a board? | surf skate
aimsp | Do you aim at a target? | aim
= Holidays
giftsday | Do people give presents then? | gift
fireworksday | Are there fireworks? | fireworks
springsea | {Does} have to do with spring? | season march april may
fallsea | {Does} have to do with fall? | autumn season october november
= Ideas
feelgood | {Does} feel good? | happy pleasant nice
badfeel | {Does} feel bad? | unpleasant hurt
inhead | {Is} only in your head? | mind thought imagine
told | Do you tell {it} to somebody? | say speak
canlose | Can you lose {it}? | lost gone
bodydo | {Is} something you do with your body? | move action exercise
numq | {Does} have to do with numbers? | count math
netq | {Does} have to do with computers or the internet? | online digital
= Dances
pairdance | {Is} danced by two partners? | couple
`, ents: `
// ================= Films (decades: before 2000 and since 1976 unless said)
@ work kfilm one film -touch ~screen y2000 modern us liked
The Wizard of Oz | 5 | y1950 -modern musicalw music frombook ~book kidhero girlhero magic kids ~scary y1990 ~farm ~tale
Star Wars | 5 | sequel space aliensin war ~futureset ~magic royalw prize ~disney ~kids y1990 ~shipin ~desert ~robot
Jaws | 2 | -modern frombook ~book sea shipin islandset scary sequel prize summer y1990
E.T. the Extra-Terrestrial / E.T. | 4 | aliensin kidhero kids sadw prize ~space ~funny y1990 ~famw
Jurassic Park | 5 | dinosin islandset frombook ~book sequel scary science prize ~kids nature ~tropic
Titanic | 5 | love sadw shipin sea truestory pastset prize ~girlhero ~snow ~cold
The Lion King | 5 | disney drawn animalstar kids musicalw music sadw prize africa royalw sequel nature ~kidhero ~rule ~comic famw ~cute
Toy Story | 5 | pixarw disney drawn kids funny sequel ~prize ~dinosin ~aliensin ~space ~comic ~cute
Frozen | 5 | -y2000 disney drawn kids musicalw music royalw girlhero snow winter cold sequel prize ~nordic magic ~pastset ~mountain ~funny ~love ~tale ~comic ~famw ~cute
Finding Nemo | 5 | -y2000 pixarw disney drawn kids sea animalstar funny sequel prize ~aus ~sadw ~kidhero ~shipin ~cute ~nature ~comic famw
The Godfather | 4 | -modern crime frombook ~book prize sequel ~it nycset ~sadw y1990 ~pastset famw ~danger
Home Alone | 5 | christmas winter snow kidhero funny kids ~crime sequel ~cold famw
Back to the Future | 4 | timetravel sequel funny ~science y1990 ~pastset ~famw
The Matrix | 4 | futureset sequel prize ~war ~danger ~robot ~nightj
Avatar | 4 | -y2000 futureset aliensin space prize sequel nature ~war ~tropic
The Avengers / Avengers: Endgame / Avengers | 5 | -y2000 superw sequel comic ~aliensin ~timetravel ~disney ~nycset ~space war
The Dark Knight | 3 | -y2000 superw comic crime sequel prize ~scary night ~war
Raiders of the Lost Ark / Indiana Jones | 4 | sequel pastset ~egypt prize ~faith y1990 ~desert ~war
Ghostbusters | 2 | nycset funny ~scary sequel ~magic y1990 ~halloween ~science
The Sound of Music | 4 | -modern musicalw music truestory pastset de prize love ~kids mountain ~war y1990 girlhero famw
Gone with the Wind | 2 | y1950 -modern frombook ~book love war pastset prize sadw girlhero y1990
Casablanca | 2 | y1950 -modern love war prize africa ~sadw y1990 ~pastset
Psycho | 3 | -modern scary crime y1990 ~frombook danger
The Shining | 3 | frombook ~book scary snow winter y1990 ~cold ~mountain
Grease | 4 | musicalw music love schoolset ~funny ~pastset dances y1990 ~girlhero ~kidhero ~summer ~wheels
Dirty Dancing | 3 | love dances music ~pastset ~summer girlhero y1990 ~musicalw
The Terminator | 2 | ~futureset timetravel sequel ~scary y1990 ~war robot danger
Alien (the film) / Alien | 3 | aliensin space scary sequel futureset girlhero y1990 ~shipin
Pulp Fiction | 2 | crime ~prize ~funny ~danger ~food
The Shawshank Redemption | 4 | crime frombook ~book ~sadw
Schindler's List | 3 | war truestory pastset prize sadw ~de ~russia ~frombook danger black white
Saving Private Ryan | 3 | war pastset prize ~fr sadw ~truestory danger ~sea
Gladiator | 2 | -y2000 it pastset war prize sadw ~sport ~royalw
The Incredibles | 4 | -y2000 pixarw disney drawn superw funny kids sequel prize ~war ~comic famw
Up | 4 | -y2000 pixarw disney drawn sadw funny kids ~latin prize ~tropic ~love ~comic ~kidhero ~cute
Inside Out | 4 | -y2000 pixarw disney drawn kids girlhero kidhero funny sequel prize ~sadw ~comic famw
Monsters, Inc. | 4 | -y2000 pixarw disney drawn kids funny sequel ~kidhero ~scary ~comic ~cute
Cars | 4 | -y2000 pixarw disney drawn kids racingw sequel ~sport fast ~wheels ~funny ~comic ~famw ~cute
Coco | 4 | -y2000 pixarw disney drawn kids mexico kidhero musicalw music prize ~sadw ~magic ~comic famw
WALL-E | 3 | -y2000 pixarw disney drawn futureset space love prize kids ~comic robot cute
Ratatouille | 3 | -y2000 pixarw disney drawn fr food animalstar prize kids funny ~cute ~comic
Snow White and the Seven Dwarfs | 3 | y1950 -modern disney drawn tale royalw girlhero musicalw music kids magic y1990 ~frombook ~pastset ~love ~comic ~de
Beauty and the Beast | 4 | disney drawn tale royalw love girlhero musicalw music fr prize kids magic ~frombook ~pastset ~comic
The Little Mermaid | 4 | disney drawn tale royalw sea girlhero musicalw music love kids magic y1990 ~frombook ~pastset ~shipin ~comic ~nordic
Zootopia | 3 | -y2000 disney drawn animalstar crime funny prize kids girlhero ~cute ~comic
Despicable Me | 4 | -y2000 drawn funny kids sequel ~crime ~cute ~comic ~famw
Kung Fu Panda | 3 | -y2000 drawn animalstar china funny sequel kids ~sport war ~comic cute
Elf (the film) / Elf | 3 | -y2000 christmas winter funny nycset ~snow ~kids
It's a Wonderful Life | 2 | y1950 -modern christmas winter snow ~sadw ~magic y1990 famw
The Nightmare Before Christmas | 3 | christmas halloween drawn musicalw music ~scary ~disney ~kids ~night ~comic
Mean Girls | 3 | -y2000 schoolset funny girlhero ~frombook ~kidhero ~fashion
Top Gun | 2 | war ~love sequel fast y1990
Mission: Impossible | 3 | sequel crime ~fast ~danger ~travel
The Fast and the Furious / Fast & Furious | 3 | -y2000 racingw crime sequel fast ~wheels ~street
Pirates of the Caribbean | 4 | -y2000 disney sea shipin magic sequel funny ~latin pastset ~islandset ~tropic ~kids ~war ~crime
Oppenheimer | 2 | -y2000 truestory pastset war science prize
Inception | 3 | -y2000 ~crime prize ~futureset ~magic ~danger
Interstellar | 3 | -y2000 space futureset science ~prize ~sadw ~robot ~famw
The Karate Kid | 3 | sport kidhero sequel ~japan y1990 ~kids war
Space Jam | 3 | sport ~drawn kids funny ~space aliensin comic ~animalstar
The Princess Bride | 3 | royalw love funny frombook ~book ~magic pastset ~tale y1990
Jumanji | 3 | ~game ~kidhero funny sequel tropic ~scary magic ~frombook ~kids ~famw
Willy Wonka & the Chocolate Factory | 3 | -modern frombook ~book kidhero kids food magic musicalw music ~uk y1990 ~famw
The Silence of the Lambs | 2 | scary crime prize frombook ~book girlhero
The Goonies | 3 | kidhero shipin funny ~sea kids y1990 ~famw
A Christmas Story | 3 | christmas winter snow kidhero funny ~pastset y1990 ~kids famw
Encanto | 3 | -y2000 disney drawn ~latin magic musicalw music girlhero kids prize ~tropic ~comic famw
Tangled | 3 | -y2000 disney drawn tale royalw girlhero magic musicalw music kids ~frombook ~pastset ~love ~comic ~de
The Notebook | 3 | -y2000 love sadw frombook ~book
La La Land | 3 | -y2000 musicalw music love dances prize ~sadw ~girlhero
Parasite | 2 | -y2000 -us korean asia prize crime ~funny ~money
Spirited Away | 3 | -y2000 -us drawn japan anime magic kidhero girlhero prize kids ~comic ~famw
Night at the Museum | 3 | -y2000 funny nycset sequel ~dinosin magic kids ~frombook
2001: A Space Odyssey | 2 | -modern space futureset science ~uk y1990 ~frombook robot
Ben-Hur | 1 | -modern pastset ~it prize ~faith racingw ~sport y1990 ~frombook
Fantasia | 2 | y1950 -modern disney drawn music classicm kids magic y1990 ~musicalw ~dinosin ~comic
Forrest Gump | 2 | love sadw ~pastset prize ~sport ~war ~funny ~frombook
Rocky | 4 | ~modern sport sequel prize y1990 war
Mary Poppins | 3 | -modern disney musicalw music magic ~book kids uk ~drawn y1990 frombook ~pastset girlhero famw
// ================= TV shows
@ work kshow one tv -touch ~screen y2000 modern us liked
The Simpsons | 5 | drawn funny yellow comic ~kids ~film y1990 ~disney famw kidhero ~nightj
Friends | 5 | funny love nycset prize ~food
Seinfeld | 4 | funny nycset y1990 prize ~food
The Office | 4 | -y2000 funny ~uk prize office ~love
Game of Thrones | 4 | -y2000 frombook ~book magic war royalw ~pastset ~scary ~uk rule ~famw
Breaking Bad | 4 | -y2000 crime science desert prize ~money ~famw ~danger
Stranger Things | 4 | -y2000 kidhero scary ~pastset ~magic ~schoolset ~famw ~aliensin ~danger
Sesame Street | 4 | -modern kids school ~nycset ~music ~funny y1990 ~musicalw ~street ~animalstar prize ~cute
Star Trek | 2 | -modern space futureset aliensin ~shipin sequel ~film ~science y1990 ~timetravel ~robot ~danger
Doctor Who | 3 | -modern -us uk timetravel space aliensin ~futureset sequel y1990 ~danger ~robot
The Big Bang Theory | 4 | -y2000 funny science ~love ~clever ~sadw
Grey's Anatomy | 3 | -y2000 health love ~sadw girlhero ~danger ~nightj
The Walking Dead | 3 | -y2000 scary ~sadw comic ~frombook danger ~famw
Squid Game | 3 | -y2000 -us korean asia money scary sadw prize ~crime ~game danger ~famw
Family Guy | 4 | drawn funny comic famw ~animalstar
South Park | 4 | drawn funny kidhero ~snow ~mountain ~schoolset comic
I Love Lucy | 2 | -modern funny love girlhero y1990 ~famw ~nycset
The Brady Bunch | 3 | -modern funny y1990 ~kids famw ~kidhero ~music
Gilligan's Island | 3 | -modern funny islandset shipin sea y1990 ~tropic
Full House | 3 | funny y1990 ~kids ~kidhero famw ~sadw
Saturday Night Live / SNL | 2 | -modern funny nycset music prize y1990 ~comedian
Jeopardy! | 4 | -modern reality money y1990 ~game clever ~school ~host
Wheel of Fortune | 2 | -modern reality wordsq money y1990 ~game ~host
American Idol | 3 | -y2000 reality music ~musicalw ~sings ~host
Survivor | 3 | -y2000 reality islandset ~nature money ~tropic ~danger ~sport
The Price Is Right | 3 | -modern reality money y1990 ~game ~shop ~host
Lost | 2 | -y2000 islandset ~scary ~magic ~sadw ~timetravel ~tropic ~danger ~shipin
The X-Files | 2 | aliensin scary crime ~science ~detective ~prize ~danger ~futureset
The Sopranos | 3 | crime prize ~it famw ~food ~money ~danger
Downton Abbey | 1 | -y2000 -us uk pastset ~love ~prize famw ~royalw ~money
The Crown | 2 | -y2000 -us uk royalw truestory pastset rule prize girlhero famw
Modern Family | 3 | -y2000 funny prize famw ~kidhero ~love
How I Met Your Mother | 3 | -y2000 funny love nycset ~food ~sadw
Glee | 1 | -y2000 schoolset musicalw music ~school ~sings ~love ~prize
The Flintstones | 3 | -modern drawn funny pastset dinosin ~kids comic y1990 famw
The Jetsons | 2 | -modern drawn funny futureset ~space comic ~kids y1990 famw ~robot
Mister Rogers' Neighborhood | 2 | -modern kids ~school ~music y1990 ~animalstar ~told
The Muppet Show / the Muppets | 3 | -modern funny music ~kids ~animalstar y1990 ~musicalw ~disney ~cute
M*A*S*H | 2 | -modern war funny ~sadw health y1990 pastset ~danger
Happy Days | 2 | -modern funny pastset y1990 famw ~music ~food ~schoolset
The Twilight Zone | 1 | -modern scary ~futureset ~aliensin y1990 ~timetravel ~magic ~prize
Law & Order | 2 | crime nycset ~detective sequel ~prize ~truestory
Baywatch | 2 | sea summer y1990 ~danger ~health ~sport ~wet
Planet Earth | 2 | -y2000 -us uk nature ~science animalstar prize ~sea ~sky
Shark Tank | 1 | -y2000 reality money ~animalstar ~business ~host
Dancing with the Stars | 2 | -y2000 reality dances music ~sport ~pairdance
// ================= Books, poems, plays and musicals
@ work kbook one book read ~touch ~paper y2000
Harry Potter and the Sorcerer's Stone / Harry Potter books / Harry Potter films | 5 | modern -us uk magic schoolset kidhero sequel film ~kfilm kids liked ~prize ~timetravel ~school
The Lord of the Rings | 4 | -modern uk magic sequel film ~kfilm ~prize war ~royalw ~pastset liked y1990 ~mountain ~aus
The Hobbit | 3 | y1950 -modern uk magic ~film ~kids ~pastset liked y1990 ~schoolread ~mountain ~aus
The Hunger Games | 4 | -y2000 modern futureset girlhero sequel film ~kfilm us ~kids ~sadw ~kidhero ~war ~game
Twilight | 3 | -y2000 modern love ~magic ~scary sequel film ~kfilm girlhero ~schoolset us ~kidhero ~night
The Cat in the Hat | 4 | -modern kids funny us ~film red white liked y1990 animalstar ~kidhero hat drawn
Green Eggs and Ham | 4 | -modern kids funny us food green y1990 drawn
The Very Hungry Caterpillar | 2 | -modern kids food nature colorful y1990 animalstar ~cute drawn
Where the Wild Things Are | 3 | -modern kids ~scary kidhero ~film us y1990 drawn
Goodnight Moon | 3 | y1950 -modern kids night us y1990 ~bedroom drawn
Charlotte's Web | 3 | -modern kids animalstar farm sadw us ~film schoolread y1990 ~girlhero ~kidhero ~nature
Charlie and the Chocolate Factory | 4 | -modern uk kids kidhero food magic ~film funny liked y1990 ~famw
Diary of a Wimpy Kid | 3 | -y2000 modern kids funny kidhero schoolset sequel us ~film ~school ~drawn
The Chronicles of Narnia / The Lion, the Witch and the Wardrobe | 3 | -modern uk magic kidhero royalw snow winter sequel ~film kids y1990 ~schoolread ~cold ~famw
Alice's Adventures in Wonderland / Alice in Wonderland | 4 | old1900 y1950 -modern uk magic girlhero kidhero royalw kids ~film ~disney y1990 ~schoolread
The Jungle Book | 3 | old1900 y1950 -modern uk ~india kidhero ~animalstar ~film ~disney tropic kids y1990 ~nature
Treasure Island | 3 | old1900 y1950 -modern uk shipin sea islandset pastset kidhero ~film y1990 ~kids
Moby-Dick | 2 | old1900 y1950 -modern us shipin sea schoolread sadw pastset y1990
Pride and Prejudice | 3 | old1900 y1950 -modern uk love girlhero schoolread pastset y1990 famw
Romeo and Juliet | 5 | old1900 y1950 -modern uk love sadw it schoolread pastset ~read ~film y1990 ~girlhero
Hamlet | 3 | old1900 y1950 -modern uk royalw sadw nordic schoolread pastset ~read y1990 ~rule famw
Macbeth | 3 | old1900 y1950 -modern uk royalw ~magic sadw schoolread pastset ~scary ~read y1990 ~rule
A Midsummer Night's Dream | 2 | old1900 y1950 -modern uk magic love funny ~greece pastset ~read y1990 royalw schoolread
The Great Gatsby | 3 | y1950 -modern us love money sadw ~nycset schoolread pastset y1990
To Kill a Mockingbird | 3 | -modern us crime schoolread kidhero prize pastset y1990 ~sadw ~girlhero
Nineteen Eighty-Four / 1984 | 3 | y1950 -modern uk futureset rule schoolread y1990
Animal Farm | 2 | y1950 -modern uk animalstar farm rule schoolread y1990
The Catcher in the Rye | 1 | -modern us nycset schoolread ~kidhero y1990
Of Mice and Men | 1 | y1950 -modern us farm sadw schoolread pastset y1990
The Odyssey | 2 | old1000 old1900 y1950 -modern greece shipin sea myth schoolread ~war ~magic pastset islandset y1990 ~royalw
The Iliad | 1 | old1000 old1900 y1950 -modern greece war myth schoolread pastset y1990 ~sadw ~royalw
Little Women | 3 | old1900 y1950 -modern us girlhero ~film ~sadw pastset schoolread y1990 ~kidhero ~love famw
A Christmas Carol | 2 | old1900 y1950 -modern uk christmas winter ~scary magic ~film pastset y1990 ~timetravel schoolread
The Adventures of Tom Sawyer | 3 | old1900 y1950 -modern us kidhero schoolread ~funny pastset y1990 ~kids
Les Misérables | 3 | old1900 y1950 -modern fr sadw pastset ~war ~crime musicalw music ~film y1990
Gulliver's Travels | 1 | old1900 y1950 -modern uk shipin sea ~islandset ~magic pastset y1990 ~schoolread
the Bible | 4 | old1000 old1900 y1950 -modern -us mideast faith pastset y1990
Lord of the Flies | 1 | -modern uk islandset kidhero schoolread y1990
Goosebumps | 3 | modern us kids scary sequel ~kidhero ~halloween
War and Peace | 1 | old1900 y1950 -modern russia war love pastset y1990 ~truestory
Hamilton | 3 | -y2000 modern us musicalw music truestory pastset rule war prize -read -book ~frombook rapm royalw
Cats | 1 | modern uk musicalw music animalstar ~film -read -book y1990 ~frombook
Wicked | 3 | -y2000 modern us musicalw music magic girlhero ~film -read frombook ~book
The Giving Tree | 1 | -modern us kids sadw nature y1990 drawn
// ================= Songs and pieces of music (titles only)
@ work ksong one music -touch ~noise ~sings
Happy Birthday to You / Happy Birthday | 5 | old1900 y1950 y2000 party ~kids ~us liked y1990
Jingle Bells | 4 | old1900 y1950 y2000 christmas winter snow kids us liked y1990 ~cold
Twinkle, Twinkle, Little Star | 4 | old1900 y1950 y2000 kids night sky ~uk liked y1990 ~space
The Star-Spangled Banner | 4 | old1900 y1950 y2000 us war rule ~sport y1990 ~truestory
Silent Night | 3 | old1900 y1950 y2000 christmas winter night faith de y1990
Yesterday | 3 | y2000 uk popm sadw ~love y1990 rockm
Hey Jude | 3 | y2000 uk popm rockm y1990 ~famw ~feelgood
Imagine | 4 | y2000 uk popm ~sadw liked y1990
Bohemian Rhapsody | 4 | y2000 uk rockm ~film liked y1990
Thriller | 4 | y2000 modern us popm scary halloween dancefloor ~dances y1990
Billie Jean | 3 | y2000 modern us popm dancefloor y1990
Hotel California | 3 | y2000 modern us rockm y1990 ~desert ~night ~travel
Smells Like Teen Spirit | 2 | y2000 modern us rockm ~schoolset ~school ~sadw
Sweet Caroline | 2 | y2000 us popm y1990 sport ~party
Y.M.C.A. | 3 | y2000 modern us dancefloor dances popm party y1990 ~funny
Hallelujah | 2 | y2000 modern ~faith sadw ~canada y1990 ~popm
My Heart Will Go On | 3 | y2000 modern popm love sadw film prize ~canada
Let It Go | 4 | modern popm disney film kids snow winter prize ~magic ~cold
Baby Shark | 4 | modern korean asia kids sea dancefloor ~animalstar ~popm cute
Für Elise | 3 | old1900 y1950 y2000 classicm de y1990 -sings
The Four Seasons | 1 | old1900 y1950 y2000 classicm it ~nature y1990 -sings
Gangnam Style | 3 | modern korean asia popm dancefloor dances funny ~party
Despacito | 3 | modern latin popm dancefloor ~love ~es
Old MacDonald Had a Farm | 4 | ~old1900 y1950 y2000 kids farm ~funny ~us y1990 ~animalstar
What a Wonderful World | 3 | y2000 us liked y1990 ~popm nature feelgood ~sky ~plays
Over the Rainbow / Somewhere Over the Rainbow | 3 | y1950 y2000 film prize sky y1990 ~popm
We Will Rock You | 3 | y2000 modern uk rockm sport y1990
All I Want for Christmas Is You | 4 | y2000 modern us popm christmas love winter ~dancefloor
Row, Row, Row Your Boat | 3 | old1900 y1950 y2000 kids shipin ~water y1990
// ================= Paintings and sculptures
@ work kart one touch deco old1900 y1950 y2000
the Mona Lisa | 5 | s3 flat it ~fr portrait ~woman brown darkhair liked y1990 pricey
The Starry Night | 4 | s3 flat nl yellow night sky ~nature liked y1990 ~space ~blue pricey
The Scream | 4 | s3 flat nordic scary orange red ~sky ~portrait y1990 pricey
The Last Supper | 3 | s6 flat it y1990 pricey food faith
The Persistence of Memory / the melting clocks | 3 | -old1900 y1950 s2 flat es ~measure brown blue y1990 pricey
Girl with a Pearl Earring | 3 | s3 flat nl portrait ~woman blue yellow ~film y1990 pricey
The Birth of Venus | 2 | s6 flat it myth sea ~woman y1990 ~portrait pricey
Sunflowers | 3 | s3 flat nl yellow nature y1990 pricey
Water Lilies | 2 | s5-6 flat fr nature green blue ~garden y1990 pricey
The Creation of Adam | 2 | s6 flat it ~touch y1990 pricey ~sky faith
Guernica | 2 | -old1900 y1950 s6 flat es war black white gray sadw y1990 truestory pricey
American Gothic | 3 | -old1900 y1950 s3 flat us farm ~aged y1990 pricey
The Great Wave off Kanagawa / The Great Wave | 3 | s2 flat japan sea blue white shipin ~mountain y1990 paper ~pricey ~nature
Whistler's Mother | 1 | s4 flat us ~uk portrait ~woman aged black gray y1990 pricey
Campbell's Soup Cans | 2 | -old1900 -y1950 s5 flat us food red white y1990 pricey
The Night Watch | 1 | s6 flat nl ~war y1990 pricey
Nighthawks | 1 | -old1900 y1950 s3 flat us night ~nycset ~food y1990 pricey
The Kiss (by Klimt) / The Kiss | 2 | -old1900 y1950 s4 flat de love gold y1990 pricey
Washington Crossing the Delaware | 1 | s6 flat us war shipin winter ~rule y1990 truestory ~snow pricey
the statue of David / Michelangelo's David | 4 | s6 stone white it portrait ~man y1990 pricey
The Thinker | 2 | -old1900 ~old1900 s4-5 metal fr portrait ~man ~clever y1990 pricey
the Venus de Milo | 3 | old1000 s4-5 stone white greece ~fr ~woman myth y1990 portrait pricey
the Pietà | 1 | s4 stone white it faith sadw y1990 pricey
Girl with Balloon | 2 | -old1900 -y1950 -y2000 s3 flat uk red ~love ~street portrait ~kidhero pricey black white
the Discobolus / the discus thrower | 1 | old1000 s4 stone greece sport portrait ~man y1990 pricey ~white
// ================= Video games
@ work kvgame one game toy -touch ~screen ~electric ~netq ~drawn ~noise modern liked
Super Mario Bros. | 5 | y2000 nintendog japan anime ~kids royalw red y1990 ~dinosin ~it
Tetris | 5 | y2000 russia blockbuild colorful y1990
Minecraft | 5 | blockbuild mplayer kids nordic ~scary
Fortnite | 4 | shooter mplayer ~islandset ~kids ~war ~funny ~dances
The Legend of Zelda | 4 | y2000 nintendog japan anime magic royalw sequel y1990
Pokémon / Pokémon games | 5 | y2000 nintendog japan anime kids ~animalstar sequel tv ~film comic cute ~kidhero ~mplayer ~magic ~drawn
Grand Theft Auto / GTA | 4 | y2000 shooter crime ~uk ~racingw ~mplayer ~street
Call of Duty | 2 | shooter mplayer sequel war ~danger
Halo (the game) / Halo | 3 | shooter space aliensin futureset mplayer sequel war
The Sims | 3 | ~kids ~famw ~home
Animal Crossing | 3 | nintendog japan anime animalstar kids ~islandset cute ~mplayer ~nature
Mario Kart | 4 | y2000 nintendog japan anime racingw mplayer kids ~royalw ~wheels fast
Angry Birds | 2 | ~daily cheap nordic ~kids funny animalstar ~shooter ~cute
Candy Crush | 3 | ~daily cheap food colorful ~uk ~cute
Pong | 2 | y2000 -modern sport y1990
Space Invaders | 3 | y2000 japan aliensin shooter space y1990 ~war anime
Street Fighter | 2 | y2000 japan anime ~sport war y1990
Mortal Kombat | 2 | y2000 scary war ~danger ~magic mplayer ~fightsp
FIFA / EA Sports FC | 3 | y2000 sport mplayer
Roblox | 4 | mplayer kids ~daily ~blockbuild
Among Us | 3 | space mplayer ~daily ~crime ~aliensin ~kids
Wii Sports | 3 | nintendog japan sport ~kids ~anime
World of Warcraft | 1 | magic mplayer war
Red Dead Redemption | 1 | shooter pastset ~mplayer
The Last of Us | 2 | shooter scary sadw tv
Final Fantasy | 1 | y2000 japan anime magic sequel y1990
Guitar Hero | 2 | music rockm
Dance Dance Revolution | 2 | y2000 japan dances music dancefloor anime
Pokémon GO | 3 | ~daily cheap ~japan ~anime ~nintendog ~travel ~street ~garden
Doom | 1 | y2000 shooter scary ~space ~war ~danger ~electric
// ================= Board games, card games and games of players
@ work kbgame game toy touch old1900 y1950 y2000 liked
chess | 5 | old1000 boardg twop clever -one ~india black white war royalw ~sport y1990 ~mplayer s3 ~flat ~wood ~home
checkers / draughts | 2 | ~old1000 boardg twop red black -one y1990 s3 ~flat ~wood ~home ~kids
Monopoly | 5 | -old1900 ~one boardg diceg money us ~home y1990 s3 ~flat ~paper ~colorful ~kids ~shop
Scrabble | 4 | -old1900 ~one boardg wordsq y1990 s3 ~flat ~paper ~home ~clever
Clue (the board game) / Clue / Cluedo | 4 | -old1900 ~one boardg diceg crime ~uk y1990 s3 ~flat ~paper ~home ~detective
Candy Land | 3 | -old1900 ~one boardg kids food colorful y1990 s3 ~flat ~paper ~home
Chutes and Ladders / Snakes and Ladders | 3 | ~one boardg diceg kids india y1990 s3 ~flat ~paper ~home
Trivial Pursuit | 2 | -old1900 -y1950 modern ~one boardg diceg ~school clever canada y1990 s3 ~flat ~paper
Risk | 2 | -old1900 -y1950 ~one boardg diceg war y1990 s3 ~flat ~paper
Battleship | 3 | -old1900 ~y1950 ~one twop war sea shipin y1990 ~boardg s3 ~plastic gray ~kids
Connect Four | 3 | -old1900 -y1950 ~one twop plastic kids red yellow y1990 ~boardg s3 blue ~home
Jenga | 3 | -old1900 -y1950 modern ~one wood blockbuild y1990 s3 brown ~home ~kids
Twister | 3 | -old1900 -y1950 ~one party colorful kids y1990 s3 ~plastic ~flat ~home ~funny bodydo
Uno | 4 | -old1900 -y1950 ~one cardg colorful red yellow green blue party kids ~home y1990 ~numq s2 pocket flat ~paper cheap ~held ~shop
poker | 4 | -one cardg money y1990 ~royalw s2 flat ~paper ~held ~red ~black ~crime
solitaire | 2 | -one cardg ~electric ~screen y1990 ~royalw ~netq s2 flat ~paper
blackjack | 3 | -one cardg money y1990 ~royalw s2 flat ~paper ~held numq ~crime
Yahtzee | 2 | -old1900 -y1950 ~one diceg y1990 ~numq s2-3 ~home
backgammon | 1 | old1000 -one boardg diceg twop mideast y1990 s3 ~flat ~wood
dominoes | 3 | -one ~china black white y1990 s2 ~wood ~home
mahjong | 1 | -one china asia y1990 s3
Go / the game of Go | 1 | old1000 -one boardg twop china japan black white clever y1990 s3 ~flat ~wood
Operation (the game) / Operation | 2 | -old1900 -y1950 ~one health kids electric noise y1990 ~boardg s3 ~plastic ~red ~home
Guess Who? | 3 | -old1900 -y1950 modern ~one twop kids y1990 ~boardg s3 ~plastic ~home
Catan / The Settlers of Catan | 2 | -old1900 -y1950 modern ~one de diceg islandset boardg s3 ~flat ~paper ~colorful
bingo | 3 | -one numq ~money ~aged y1990 s2
tic-tac-toe | 3 | old1000 -one twop write ~paper kids y1990 s2
charades | 2 | -one party y1990 ~wordsq ~funny ~bodydo
@ idea kbgame game toy kids bodydo old1900 y1950 y2000 liked
hide-and-seek | 4 | old1000 garden ~home y1990 made ~kidsjob ~funny
tag (the game) | 3 | old1000 y1990 made ~fast ~sport ~garden
hopscotch | 2 | street y1990 made ~garden
rock, paper, scissors | 3 | twop ~held ~asia y1990 made
// ================= Bands
@ idea kband music noise ~someone ~person ~human ~alive ~touch one sings plays y2000 liked
The Beatles / the Fab Four | 5 | uk rockm popm man film y1990 prize ~yellow ~sea
The Rolling Stones | 4 | uk rockm man y1990 aged red prize
the band Queen / Queen | 4 | uk rockm man ~film y1990 ~sport ~royalw ~costume ~prize
ABBA | 2 | nordic popm dancefloor ~woman ~man y1990
Pink Floyd | 3 | uk rockm man y1990 ~space ~colorful ~light ~school ~prize aged
U2 | 2 | ~modern ie rockm man y1990 prize
Coldplay | 3 | modern uk rockm popm man prize ~colorful
Nirvana | 3 | modern us rockm man y1990 fewmem ~water ~sadw
Metallica | 3 | modern us rockm man ~scary y1990 ~black prize ~war
AC/DC | 3 | aus rockm man y1990
KISS (the band) / KISS | 3 | us rockm man costume black white ~scary y1990
The Beach Boys | 2 | us popm man summer sea y1990 ~rockm
BTS | 4 | -y2000 modern korean asia popm man dancefloor dances -plays
Backstreet Boys | 3 | modern us popm man dances ~dancefloor -plays
Spice Girls | 4 | modern uk popm woman ~dances ~dancefloor ~fashion -plays
One Direction | 2 | -y2000 modern uk ~ie popm man -plays
Destiny's Child | 1 | modern us popm woman fewmem -plays
The Jackson 5 | 3 | us popm man dances y1990 ~dancefloor ~plays
Bee Gees | 2 | uk ~aus popm dancefloor man y1990 fewmem
Fleetwood Mac | 2 | uk us rockm ~woman ~man y1990 prize ~love
Eagles / the Eagles | 2 | us rockm man y1990 ~desert prize aged
Guns N' Roses | 3 | modern us rockm man y1990 ~red ~weapon ~crime
Black Sabbath | 1 | uk rockm man scary y1990 black ~halloween ~magic aged
Daft Punk | 2 | modern fr dancefloor man costume hat ~robot -sings fewmem ~popm
Blackpink | 3 | -y2000 modern korean asia popm woman dances dancefloor -plays
Simon & Garfunkel | 1 | us popm man y1990 fewmem ~rockm
Village People | 1 | modern us dancefloor costume man hat y1990 ~popm ~funny -plays ~dances
// ================= Brands and companies
@ idea brand made one ~touch ~business y2000
Apple Inc. / Apple | 5 | modern techb us white gray ~black liked ~pricey y1990 ~shopb ~netq
Google | 5 | modern netq us colorful daily ~techb ~logoletter
Microsoft | 4 | techb netq us colorful ~game y1990 ~office ~modern
Amazon.com / Amazon | 5 | modern netq us ~shopb ~streams black orange ~techb ~clothesb
Facebook | 4 | -y2000 modern netq socialm us blue white logoletter ~talk ~daily
Instagram | 4 | -y2000 modern netq socialm us colorful pink purple orange ~streams ~talk ~daily
YouTube | 4 | -y2000 modern netq streams ~socialm us red white ~daily
TikTok | 4 | -y2000 modern netq socialm streams china asia black ~dances ~music ~talk ~daily
Netflix | 4 | modern netq streams us red black logoletter ~tv ~film
Twitter / X | 3 | -y2000 modern netq socialm us ~logoanimal ~blue ~black ~logoletter ~talk
Snapchat | 3 | -y2000 modern netq socialm us yellow ~talk white
WhatsApp | 3 | -y2000 modern netq talk green ~socialm
Spotify | 3 | -y2000 modern netq streams music nordic green black
Uber | 3 | -y2000 modern netq travel us black ~street white
eBay | 2 | modern netq us colorful money
Disney / the Walt Disney Company | 5 | y1950 disney film tv us blue ~streams kids liked y1990 ~magic ~comic
Nike | 5 | -y1950 clothesb sport us black white liked y1990 -modern ~fashion
Adidas | 4 | -y1950 -modern clothesb sport de black white y1990 ~fashion
Puma (the brand) / Puma | 2 | -y1950 -modern clothesb sport de logoanimal black y1990 ~fashion
Levi's | 2 | old1900 y1950 clothesb us red blue y1990 fashion
Gucci | 3 | y1950 -modern clothesb luxb fashion it logoletter green red gold pricey y1990
Louis Vuitton | 2 | old1900 y1950 clothesb luxb fashion fr logoletter brown gold pricey y1990
Chanel | 3 | y1950 clothesb luxb fashion fr logoletter black white pricey smell y1990
Rolex | 3 | y1950 luxb de measure green gold pricey y1990 ~fashion
Tiffany & Co. | 1 | old1900 y1950 luxb fashion us blue love pricey y1990 ~deco
IKEA | 2 | y1950 shopb nordic blue yellow home y1990
Walmart | 4 | -modern shopb us blue yellow y1990 ~clothesb
Target (the store) / Target | 3 | -modern shopb us red white y1990 ~clothesb
Lego | 4 | y1950 -modern toy blockbuild kids nordic red yellow liked y1990 ~plastic ~home ~shop
Crayola | 2 | y1950 write colorful kids us y1990 ~toy ~home shop ~old1900 yellow green cheap
Nintendo | 4 | y1950 game toy techb nintendog japan red white y1990 ~old1900 ~kids ~anime
Sony / PlayStation | 3 | y1950 -modern techb game japan black blue y1990
Samsung | 3 | y1950 techb korean asia blue y1990 ~netq
Tesla | 4 | -y2000 modern carmaker electric us red logoletter ~wheels ~engine ~travel pricey ~fast ~street
Toyota | 3 | y1950 carmaker japan y1990 ~logoletter ~wheels ~engine ~travel pricey ~street ~red ~cheap
Ford | 4 | y1950 carmaker us blue y1990 ~wheels ~engine ~travel pricey ~street -old1900
Ferrari | 2 | y1950 carmaker luxb it red yellow logoanimal fast racingw pricey y1990 ~wheels ~engine ~travel black ~street ~sport
BMW | 3 | y1950 carmaker ~luxb de blue white ~logoletter y1990 ~wheels ~engine ~travel ~black ~street pricey fast
Mercedes-Benz | 3 | y1950 carmaker ~luxb de gold pricey y1990 ~wheels ~engine ~travel ~street ~old1900
Volkswagen / VW | 3 | y1950 carmaker de blue white logoletter y1990 ~wheels ~engine ~travel pricey ~street ~cute ~cheap
Honda | 2 | -modern carmaker japan red logoletter y1990 ~wheels ~engine ~travel pricey ~street ~fast
Lamborghini | 2 | -modern carmaker luxb it logoanimal gold black fast pricey y1990 ~wheels ~engine ~travel
Harley-Davidson | 2 | y1950 engine travel us orange black y1990 ~wheels pricey -old1900
Porsche | 2 | y1950 carmaker luxb de logoanimal fast pricey y1990 ~wheels ~engine ~travel ~gold ~red ~black
Hyundai | 1 | -modern carmaker korean asia logoletter blue y1990 ~wheels ~engine ~travel pricey ~street
Boeing | 1 | y1950 travel us blue y1990 ~fly ~sky
FedEx | 2 | us purple orange travel y1990 -modern
UPS | 1 | y1950 us brown yellow travel y1990 ~logoletter -old1900
Visa (the card company) / Visa | 2 | -modern money blue y1990 ~plastic ~yellow
McDonald's | 5 | -y1950 -modern food us red yellow logoletter y1990 street ~kids
Starbucks | 4 | -y1950 food us green white y1990 ~smell street -modern
Burger King | 3 | -y1950 -modern food us red orange blue y1990 street ~yellow royalw
KFC / Kentucky Fried Chicken | 3 | -y1950 -modern food us red white ~logoletter y1990 street
Domino's | 2 | -y1950 -modern food us red blue y1990 street
Taco Bell | 2 | -y1950 -modern food us purple ~mexico y1990 street ~pink
Marvel | 3 | y1950 comic superw film us red white y1990 ~read ~tv ~disney
Xbox | 2 | -y2000 modern techb game us green ~logoletter netq
Wikipedia | 3 | -y2000 modern netq read school ~logoletter
// ================= Jobs
@ idea kjob human ~person alive touch moves legs face s4 -one ~man ~woman old1900 y1950 y2000
a firefighter / fireman | 5 | unifj hat danger emergj ~drivej hot street strong liked y1990 ~nightj ~wheels ~noise
a police officer / policeman / cop | 5 | unifj hat crime emergj ~drivej street ~danger y1990 ~detective ~nightj ~wheels ~weapon
a doctor | 5 | old1000 health studyjob ~emergj clever y1990 ~unifj ~science hospj ~nightj
a nurse | 4 | health unifj ~emergj y1990 ~studyjob ~old1000 nightj hospj
a dentist | 4 | health studyjob ~kidsjob y1990 ~unifj ~clean ~scary
a teacher | 5 | old1000 school office kidsjob ~write y1990 ~studyjob talk ~clever
a farmer | 4 | old1000 farm outj animaljob food nature ~drivej ~hat y1990 ~strong
a chef / cook | 4 | old1000 food kitchen hat ~unifj ~hot y1990
a baker | 3 | old1000 food kitchen ~hat sellj ~hot y1990 ~unifj ~smell ~nightj
a pilot | 4 | -old1900 fly sky travel unifj hat drivej ~studyjob y1990 ~danger ~nightj
a flight attendant | 3 | -old1900 fly travel unifj ~food y1990 ~sky
an astronaut | 4 | -old1900 -y1950 astronaut space unifj hat danger studyjob science y1990 ~fly ~travel ~sky ~costume ~explorer
a soldier | 4 | old1000 soldier unifj hat danger ~outj strong y1990 ~weapon war
a sailor | 3 | old1000 sea water ~unifj ~hat travel y1990 ~outj ~drivej ~explorer ~danger ~war
a mail carrier / mailman / postman | 2 | talk unifj street outj ~drivej ~hat y1990 ~old1000 ~wheels ~paper ~daily
a mechanic | 3 | fixer ~wheels ~engine y1990 ~unifj ~street ~danger
a plumber | 3 | fixer ~bath ~water y1990 home ~wet
an electrician | 2 | fixer electric ~danger y1990 ~home ~light
a carpenter | 3 | old1000 fixer y1990 ~blockbuild ~home ~strong
a construction worker / builder | 4 | old1000 fixer outj hat ~danger strong street y1990 blockbuild ~unifj
a lawyer | 2 | crime studyjob office y1990 ~old1000 ~clever ~money talk ~business
a judge | 2 | old1000 crime studyjob ~costume ~aged ~rule y1990 ~unifj ~clever talk office
a scientist | 4 | scientist studyjob clever y1990 ~unifj ~hospj ~space ~health
an engineer | 3 | studyjob ~fixer ~science ~clever y1990 ~office ~scientist ~metal ~electric
an architect | 2 | studyjob ~write y1990 ~blockbuild ~fixer ~clever ~office ~deco ~home
an artist / a painter | 4 | old1000 painter ~write y1990
a musician | 4 | old1000 plays music stagej y1990 ~noise ~nightj
a singer | 4 | old1000 sings music stagej y1990 ~noise ~nightj
an actor / an actress | 4 | old1000 actor stagej film tv y1990 ~camj
a dancer | 3 | old1000 dances stagej ~sport y1990 ~music ~fashion
a writer / an author | 3 | old1000 writer write book read y1990 ~wordsq ~office ~home ~clever
a journalist / a reporter | 3 | write talk ~tv y1990 ~read ~office ~writer ~camj ~travel
a photographer | 2 | ~travel y1990 ~outj camj ~stagej ~fashion ~deco ~party ~film
a veterinarian / a vet | 2 | animaljob health studyjob y1990 ~unifj ~farm ~science
a zookeeper | 3 | animaljob outj ~unifj y1990 ~nature ~kids ~danger
a lifeguard | 3 | sea water emergj outj summer ~unifj ~sport y1990 ~danger ~health
a librarian | 3 | read book ~school y1990 ~wordsq ~kidsjob ~office ~old1000 ~home ~cheap
a cashier | 3 | sellj money ~daily y1990 ~unifj numq
a waiter / a waitress | 3 | food ~sellj ~unifj y1990 ~nightj ~party ~cheap
a bus driver | 3 | drivej travel street ~kidsjob ~unifj y1990 ~old1900 ~wheels ~engine ~school ~kids
a truck driver | 3 | -old1900 drivej travel street y1990 ~nightj ~wheels ~engine ~danger
a taxi driver | 2 | drivej travel street y1990 ~money nightj ~wheels ~engine ~nycset ~cheap
a janitor | 2 | clean ~office y1990 ~unifj ~fixer ~nightj ~school
a garbage collector | 2 | clean street outj ~drivej unifj smell y1990 ~nightj ~wheels ~engine ~noise
a hairdresser | 3 | fashion ~sellj y1990 ~shop ~deco
a butcher | 2 | old1000 food sellj y1990 shop ~danger
a fisherman | 3 | old1000 sea water outj food ~animaljob y1990 ~smell ~danger ~nature ~shipin
a lumberjack | 1 | forest outj strong y1990 ~nature ~mountain danger ~hat
a miner | 1 | old1000 danger hat ~mountain y1990 ~strong ~stone
a cowboy | 3 | outj animaljob farm hat us y1990 ~danger ~desert ~film ~strong ~weapon
a clown | 4 | comedian funny costume stagej ~kidsjob ~scary party y1990 ~old1000 ~kids ~hat ~noise
a magician | 3 | magic stagej ~costume hat party ~kidsjob y1990 ~old1000 ~funny ~nightj
an accountant | 2 | money office numq y1990 ~studyjob ~clever ~business ~measure
a computer programmer | 3 | -old1900 -y1950 netq office y1990 ~studyjob ~clever ~science electric ~screen ~home
a surgeon | 2 | health studyjob unifj y1990 ~emergj ~hat ~costume hospj
a pharmacist | 2 | health studyjob sellj y1990 ~unifj ~science ~hospj ~shop
a paramedic | 2 | health emergj drivej unifj y1990 -old1900 ~y1950 ~hospj nightj ~wheels ~danger ~noise
a detective | 3 | detective crime clever y1990 ~film ~book ~hat
a spy | 3 | ~crime ~war danger y1990 ~camj ~nightj ~travel ~costume ~detective ~film clever
a park ranger | 2 | outj forest unifj hat ~animaljob y1990 ~garden ~mountain ~old1900 ~nature
a gardener | 2 | old1000 garden outj nature y1990 ~home ~cheap
a model | 3 | y1990 ~deco stagej ~fashion ~old1900 ~camj ~pricey
a coach | 3 | sport ~kidsjob y1990 ~outj ~school ~strong
a referee | 2 | unifj y1990 ~outj ~danger sport ~fast
a priest | 3 | old1000 faith ~costume y1990 ~unifj ~told talk ~music ~party
a babysitter / a nanny | 3 | kidsjob y1990 ~nightj ~cheap home ~kids ~funny ~cute
a professor | 2 | school studyjob clever ~aged y1990 office ~scientist
a mayor | 2 | rule office y1990 ~talk ~money ~leader
an archaeologist | 1 | science studyjob ~outj ~desert y1990 scientist ~explorer
an astronomer | 1 | old1000 science space night studyjob y1990 sky ~clever scientist nightj
a blacksmith | 1 | old1000 hot fixer strong y1990 ~danger ~farm
a YouTuber / an influencer | 3 | -old1900 -y1950 -y2000 camj stagej ~netq ~screen ~home ~electric ~funny ~host
a DJ | 2 | -old1900 music dancefloor party y1990 ~stagej ~noise ~electric ~night ~plays nightj
a news anchor | 1 | -old1900 tv host talk y1990 ~stagej camj ~nightj ~screen
// ================= Sports
@ idea ksport sport made bodydo old1900 y1950 y2000
soccer / football (soccer) | 5 | ballsp teamspt goalsp olymp ~europe ~latin liked tv y1990 ~uk
basketball | 5 | ballsp teamspt indoorsp olymp us tv liked ~goalsp y1990 ~aimsp
baseball | 5 | ballsp teamspt clubsp us ~japan summer tv ~olymp liked y1990 hat
American football / football | 5 | ballsp teamspt us tv hat ~danger strong ~goalsp y1990 ~fallsea
tennis | 5 | ballsp racketsp olymp ~twop summer y1990 tv ~uk
golf | 4 | ballsp clubsp aimsp olymp ~uk y1990 ~summer tv ~money
ice hockey / hockey | 4 | icesp teamspt clubsp goalsp olymp winter cold canada us hat ~danger y1990 ~indoorsp snow ~fast ~strong ~tv
volleyball | 2 | ballsp teamspt olymp ~summer ~sea y1990 ~indoorsp
swimming | 5 | old1000 water olymp summer ~sea y1990 ~racingw ~indoorsp ~wet
boxing | 4 | fightsp olymp strong twop y1990 ~indoorsp ~judgedsp ~old1000 war ~held ~red ~danger
wrestling | 3 | old1000 fightsp olymp strong indoorsp twop y1990 ~danger war ~tv ~costume
running / track and field | 4 | old1000 olymp fast y1990 ~racingw ~health
gymnastics | 2 | olymp indoorsp strong y1990 ~dances judgedsp ~kids
skiing | 2 | snow winter cold mountain olymp fast y1990 ~racingw ~danger ~nature ~hat
snowboarding | 3 | -old1900 -y1950 snow winter cold mountain boardsp olymp y1990 ~judgedsp ~danger ~fast ~modern ~hat
surfing | 3 | sea water boardsp summer olymp ~aus ~us y1990 judgedsp ~wet ~danger ~old1000 ~tropic ~nature
skateboarding | 3 | -old1900 -y1950 boardsp street wheels olymp ~kids y1990 ~judgedsp ~danger ~fast ~travel ~hat
cycling | 3 | wheels olymp ~travel ~fr y1990 ~racingw ~fast ~hat
bowling | 3 | ballsp aimsp indoorsp us y1990
table tennis / ping-pong | 3 | ballsp racketsp indoorsp olymp china twop y1990
badminton | 1 | racketsp olymp indoorsp ~asia y1990 ~china
cricket | 2 | ballsp teamspt clubsp uk india aus y1990 ~olymp
rugby | 2 | ballsp teamspt uk aus ~danger strong y1990 ~olymp
lacrosse | 1 | ballsp teamspt clubsp goalsp us canada y1990 ~olymp ~hat
softball | 1 | ballsp teamspt clubsp us y1990 ~olymp old1900
figure skating | 3 | icesp judgedsp winter cold olymp ~dances music y1990 ~indoorsp snow ~tv
karate | 3 | fightsp japan ~olymp ~kids twop y1990 indoorsp war
taekwondo | 1 | -old1900 -y1950 fightsp korean asia olymp twop y1990 indoorsp war
fencing | 1 | fightsp olymp ~weapon ~fr twop y1990 indoorsp ~danger war ~costume
archery | 2 | old1000 aimsp olymp ~weapon y1990
sailing | 2 | water sea olymp y1990 shipin racingw ~old1000 ~travel ~summer ~nature
horse racing | 2 | old1000 fast money ~uk y1990 racingw ~danger ~hat
car racing / Formula One / NASCAR | 2 | engine wheels fast racingw danger y1990 ~noise ~us ~old1900 tv hat ~bodydo
weightlifting | 2 | olymp y1990 indoorsp ~health strong
the marathon | 3 | olymp greece ~fast y1990 racingw
diving | 2 | water olymp judgedsp y1990 ~indoorsp ~wet ~sea
darts | 2 | aimsp indoorsp uk y1990 ~bodydo
pool / billiards | 2 | ballsp clubsp indoorsp ~aimsp y1990 ~bodydo
curling | 1 | icesp teamspt olymp winter cold aimsp canada y1990 indoorsp snow
rock climbing | 2 | mountain olymp ~danger y1990 ~indoorsp ~strong ~nature
fishing | 3 | old1000 water nature food y1990 ~shipin ~sea ~summer ~bodydo
sumo / sumo wrestling | 1 | old1000 fightsp japan strong twop y1990 ~indoorsp war
mixed martial arts / MMA | 2 | -old1900 -y1950 modern fightsp danger twop indoorsp war ~us
skydiving | 2 | -old1900 fly sky danger y1990 ~scary
yoga | 2 | old1000 ~ksport india ~health y1990 bodydo
// ================= Holidays and days people celebrate
@ idea kday made party old1900 y1950 y2000
Christmas | 5 | old1000 christmas winter snow ~faith giftsday liked ~kids red green food ~night y1990 ~light ~cold ~deco ~magic ~white
Halloween | 5 | halloween fallsea scary costume kids night food orange black ~us ~ie y1990 ~deco ~old1000 ~magic
Thanksgiving | 4 | us food fallsea canada y1990 ~party
Easter | 4 | old1000 springsea faith ~kids food colorful y1990 ~giftsday ~garden ~party
New Year's Eve | 4 | fireworksday winter night y1990 ~noise ~light ~sky ~old1000
Valentine's Day | 4 | love giftsday red pink winter y1990 ~party
the Fourth of July / Independence Day | 4 | us fireworksday summer ~rule ~food red white blue y1990 ~noise ~light ~sky ~night
St. Patrick's Day | 3 | ie green springsea ~faith y1990
Hanukkah | 3 | old1000 faith winter light giftsday ~mideast y1990 ~night ~food blue white ~party
Diwali | 1 | old1000 india asia faith light fireworksday fallsea y1990 ~giftsday ~night ~food
Chinese New Year / Lunar New Year | 3 | old1000 china asia fireworksday red winter y1990 ~giftsday ~light gold ~money ~food
Mother's Day | 3 | -old1900 giftsday ~love y1990 ~party ~pink ~garden ~springsea famw ~woman ~food ~feelgood
Father's Day | 2 | -old1900 giftsday y1990 ~party ~summer famw ~man ~sport ~feelgood
Mardi Gras / Carnival | 2 | old1000 costume music ~dances ~latin ~us ~fr y1990 ~faith ~food purple green gold
Cinco de Mayo | 1 | mexico springsea y1990
April Fools' Day | 3 | funny springsea -party y1990
Groundhog Day | 1 | winter us ~film y1990 ~timetravel ~snow -party
Earth Day | 1 | -old1900 -y1950 nature springsea -party y1990 ~us green blue
the Day of the Dead | 2 | mexico ~scary fallsea food colorful ~film y1990 ~halloween ~party ~faith ~costume
a birthday | 5 | old1000 giftsday ~kids food liked y1990
a wedding | 5 | old1000 love giftsday ~music ~dances white ~faith y1990 pricey ~food
graduation | 3 | school ~springsea ~summer hat y1990 ~giftsday
@ idea kday made old1900 y1950 y2000
a funeral | 2 | old1000 sadw badfeel ~faith black y1990
a parade | 3 | old1000 music y1990 ~noise ~party street ~summer
a concert | 3 | old1000 music noise ~party y1990 ~night ~pricey ~stagej
the Olympic Games / the Olympics | 5 | sport olymp greece old1000 ~summer ~winter -kday khist ~party y1990 tv
the Super Bowl | 2 | -old1900 -y1950 sport us ballsp tv winter party food y1990 teamspt
the World Cup | 4 | -old1900 sport ballsp goalsp y1990 teamspt tv
// ================= Events and ages of history
@ idea khist one
the Moon landing | 2 | space us science astronaut -old1900 -y1950 y2000 tv made y1990 ~sky
World War II / the Second World War | 4 | war y1950 y2000 ~de ~us europe y1990 sadw ~made danger ~scary ~film ~fly ~sky ~japan
World War I / the First World War | 3 | war y1950 y2000 europe y1990 sadw ~made danger
the American Revolution | 3 | war us uk rule y1950 y2000 y1990 ~made danger
the Civil War / the American Civil War | 3 | war us y1950 y2000 y1990 sadw ~made danger
the French Revolution | 1 | fr rule ~war y1950 y2000 y1990 ~made ~danger
the fall of the Berlin Wall | 2 | de rule y2000 y1990
the Gold Rush | 1 | us money gold y1950 y2000 y1990 ~made
the Stone Age | 2 | y1950 y2000 ktime stone y1990 ~nature
the Middle Ages | 3 | old1000 old1900 y1950 y2000 europe ~war ~rule ktime y1990
the Renaissance | 1 | y1950 y2000 it europe ktime y1990 ~made
the Wild West | 3 | old1900 y1950 y2000 us desert ~film y1990 ~danger ~crime
the Ice Age | 2 | y1950 y2000 cold snow nature ktime y1990 ~winter ~science ~danger
the Cold War | 1 | war russia us y2000 y1990 ~sadw ~made ~danger ~rule ~space
the Big Bang | 2 | space science nature y1950 y2000 y1990 hot
// ================= Feelings
@ idea kfeel inhead old1000 old1900 y1950 y2000
love | 5 | love feelgood liked red pink y1990 ~canlose ~faceq
happiness / joy | 4 | feelgood liked y1990 ~canlose faceq
sadness | 3 | badfeel sadw y1990 faceq ~wet
anger | 3 | badfeel ~hot ~red y1990 faceq ~danger ~noise
fear | 4 | badfeel scary y1990 faceq
jealousy | 2 | badfeel ~green y1990 ~faceq ~love
boredom | 2 | ~badfeel y1990 faceq ~school ~home ~daily
hope | 3 | feelgood y1990 canlose ~faceq
hunger | 2 | badfeel food y1990 ~health ~faceq ~daily
pain | 3 | badfeel health -inhead y1990 faceq
// ================= Times
@ idea ktime ~made old1000 old1900 y1950 y2000
time | 5 | measure numq ~one y1990 daily canlose
a day | 4 | numq daily y1990 ~canlose light ~night
a year | 4 | numq y1990 ~canlose ~party ~space ~science
the weekend | 3 | feelgood liked y1990 -old1000 ~old1900 ~home ~sport ~party ~bedroom
morning | 3 | daily ~light y1990 ~school ~bedroom
the future | 3 | ~science y1990 ~futureset ~inhead ~timetravel ~space ~robot
spring | 3 | springsea nature garden -made y1990 ~green
summer | 4 | summer hot nature feelgood liked -made y1990
fall / autumn | 3 | fallsea nature orange brown -made y1990
winter | 4 | winter cold snow nature -made y1990 white
// ================= School and learning
@ idea ksubj school made old1900 y1950 y2000 office ~kids
math / mathematics | 5 | old1000 numq clever y1990 ~science
history | 2 | old1000 ~war ~rule y1990
science | 4 | science clever y1990 ~space
English / language arts | 3 | read write wordsq ~uk ~us y1990 ~book
geography | 3 | ~travel y1990
gym / physical education / P.E. | 3 | sport y1990 ~health ~bodydo
art (class) | 3 | painter write deco ~old1000 y1990
music (class) | 1 | music noise y1990
@ idea school made old1900 y1950 y2000 kids
recess | 3 | feelgood ~garden ktime toy y1990 office ~bodydo
homework | 2 | write ~badfeel home y1990 ~paper ~office
a test / an exam | 3 | ~badfeel write office y1990 ~paper ~kids ~canlose
// ================= Ideas, words and other things one can't touch
@ idea old1000 old1900 y1950 y2000
a dream | 5 | night inhead ~feelgood bedroom ~magic y1990 ~canlose
a nightmare | 3 | night inhead scary badfeel bedroom y1990
a secret | 4 | told y1990 ~made ~canlose -inhead ~crime ~magic
a joke | 4 | funny told made liked y1990 ~feelgood
a lie | 3 | told made ~badfeel ~crime y1990 ~faceq
a wish | 3 | inhead ~magic y1990 ~feelgood ~told ~party ~sky ~night
a promise | 3 | told y1990 ~made ~inhead ~love ~party ~rule
an idea | 3 | inhead clever y1990 ~told ~science
a memory | 3 | inhead y1990 canlose ~sadw ~feelgood
luck | 3 | ~feelgood ~green ~money ~magic y1990 ~canlose ~ie ~game
friendship | 3 | ~love feelgood liked y1990 ~canlose
peace | 3 | feelgood war ~rule y1990 ~made ~canlose white
freedom | 2 | feelgood ~rule y1990 canlose ~war ~us
money | 5 | money touch made numq daily ~green ~paper ~metal ~home ~pocket hand y1990 canlose
the internet / the web | 5 | -old1000 -old1900 -y1950 modern netq made electric talk daily y1990 ~home ~us ~science
gravity | 2 | science space nature y1990
a name | 3 | wordsq told made y1990 ~kids
a number | 2 | numq school made y1990 ~measure
zero | 1 | numq made ~round y1990
the alphabet | 3 | wordsq school kids read made y1990 ~office
a story | 3 | told book read ~kids made y1990
silence | 2 | ~night y1990 ~bedroom ~school ~nightj
sleep | 3 | night bedroom health ~feelgood y1990 daily bodydo ~canlose
a hug | 3 | feelgood y1990 bodydo ~love ~kids ~soft ~cute
a kiss | 3 | love feelgood y1990 bodydo ~faceq ~red ~pink
a smile | 3 | feelgood ~funny y1990 bodydo faceq ~cute
a laugh / laughter | 3 | funny noise feelgood y1990 bodydo faceq
Wi-Fi | 3 | -old1000 -old1900 -y1950 modern netq made electric daily home
a computer virus | 2 | -old1000 -old1900 -y1950 modern netq made ~crime badfeel ~y1990 ~electric ~danger ~screen ~office ~health
an email | 3 | -old1000 -old1900 -y1950 modern netq made talk write daily y1990 ~read ~electric office
a text message | 3 | -old1000 -old1900 -y1950 -y2000 ~y2000 modern netq made talk write daily ~read ~electric ~screen ~kids ~pocket
social media | 3 | -old1000 -old1900 -y1950 -y2000 modern netq made talk daily ~electric ~screen ~funny ~kids ~liked
music | 4 | music noise feelgood liked made y1990 ~home ~daily
a vacation | 4 | travel summer feelgood liked y1990 ~old1000 ~pricey
a magic trick | 1 | magic made party y1990
// ================= Dances
@ idea kdance dances music dancefloor bodydo made old1900 y1950 y2000 y1990
ballet | 4 | ~fr ~russia classicm y1990 ~costume
the tango | 3 | latin pairdance ~love y1990 ~old1900 ~sadw ~fashion
salsa dancing / salsa (the dance) | 3 | -old1900 latin pairdance dancefloor y1990 ~us ~party ~fast ~food
the waltz | 3 | pairdance de classicm y1990
hip-hop dance / breakdancing | 3 | -old1900 -y1950 rapm street y1990 ~olymp judgedsp ~modern ~sport
tap dance | 2 | noise us y1990
the Macarena | 4 | -old1900 -y1950 modern ksong es popm dancefloor party -y1990 ~funny
square dance | 1 | us farm ~pairdance y1990
the twist | 1 | -old1900 -y1950 us rockm popm y1990
the moonwalk | 3 | -old1900 -y1950 modern us popm y1990
belly dance | 1 | old1000 mideast ~egypt y1990
flamenco | 1 | es y1990
the hula | 2 | old1000 us tropic y1990 ~sea
// ================= Kinds of music
@ idea kgenre music noise made y2000
rock / rock and roll | 4 | rockm us uk y1990 ~dancefloor
pop music | 4 | popm dancefloor y1990
jazz | 3 | old1900 y1950 us y1990 ~dancefloor ~nightj ~night ~plays ~nycset
country music | 3 | y1950 us y1990 ~dancefloor ~farm ~sadw ~desert ~sings
hip-hop / rap | 4 | rapm us dancefloor y1990 ~dances
classical music | 3 | old1900 y1950 classicm de it europe y1990
reggae | 2 | latin y1990 ~dancefloor ~tropic
heavy metal | 2 | rockm ~scary y1990
opera | 3 | old1900 y1950 classicm it sings y1990
disco | 2 | dancefloor dances y1990 ~night ~party
K-pop | 3 | modern korean asia popm dances ~y1990 dancefloor
electronic dance music / EDM / techno | 1 | modern dancefloor electric y1990
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
