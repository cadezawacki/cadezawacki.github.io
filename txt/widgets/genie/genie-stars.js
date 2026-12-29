/* What the genie knows about stars of stage, screen and sport: singers and musicians, actors, directors,
 * comedians, TV hosts, athletes, dancers, designers, chefs, magicians and internet stars. Only their work, time,
 * country and how they look in public; nothing private. */
(function () {
  const P = { id: 'stars', qs: `
= Stars: kinds of music
st.mrock | {Is} known for rock music? | rock and roll band guitar
st.mmetal | {Is} known for heavy metal or hard rock? | metal loud
st.mpop | {Is} known for pop music? | pop charts hits
st.mrap | {Is} a rapper? | hip hop rap
st.mcountry | {Is} known for country music? | nashville cowboy
st.msoul | {Is} known for soul, R&B or funk? | rhythm and blues motown disco
st.mjazz | {Is} known for jazz or blues? | swing big band
st.mfolk | {Is} known for folk songs? | acoustic songwriter
st.mclassic | {Is} known for opera or classical music? | orchestra tenor
st.spanish | {Does} sing in Spanish? | latin reggaeton salsa
st.mdj | {Is} a DJ? | electronic dance music producer
st.korea | Do you link {it} with South Korea? | korean k-pop seoul
= Stars: making music
st.inband | {Was} a member of a famous band? | group member rock band
st.boyband | {Was} in a boy band or a girl group? | pop group
st.guitar | {Is} known for playing the guitar? | guitarist
st.piano | {Is} known for playing the piano or the keyboards? | pianist
st.drums | {Does} play the drums? | drummer
st.horn | {Does} play the trumpet or the saxophone? | jazz brass
st.filmscore | {Does} write the music for films? | composer soundtrack score
st.producer | {Is} known as a record producer? | beats studio producer
st.beatle | {Was} one of the Beatles? | beatles liverpool
st.stones | {Was} in the Rolling Stones? | rolling stones
st.bondsong | {Has} sung the song of a James Bond film? | bond theme 007
= Stars: films
st.oscar | {Has} won an Oscar? | academy award
st.action | {Is} known for action films? | action star fights chases
st.martial | {Is} known for kung fu or karate? | martial arts fighting
st.western | {Has} starred in Westerns? | cowboy films
st.horror | {Is} known for horror films? | scary movies
st.romcom | {Is} known for romantic comedies? | romance love films
st.musical | {Has} starred in a musical, on stage or in a film? | broadway song and dance
st.silent | {Was} a star of silent films? | black and white old films
st.childstar | {Was} already famous as a child? | child actor child star young
st.voice | {Has} been the voice of a cartoon character? | animated voice actor
st.superrole | {Has} played a superhero? | marvel dc superhero
st.marvel | {Has} been in a Marvel film? | avengers mcu x-men
st.batman | {Has} played Batman? | bruce wayne
st.spiderman | {Has} played Spider-Man? | peter parker
st.joker | {Has} played the Joker? | batman villain
st.bond | {Has} played James Bond? | 007 spy
st.starwars | {Does} have to do with the Star Wars films? | jedi
st.startrek | {Does} have to do with Star Trek? | spock enterprise
st.hpfilm | {Does} have to do with the Harry Potter films? | hogwarts wizard
st.lotr | {Does} have to do with The Lord of the Rings films? | hobbit
st.godfather | {Does} have to do with The Godfather films? | mafia gangster corleone
st.pirates | {Was} in Pirates of the Caribbean? | pirate jack sparrow
st.titanic | {Does} have to do with the film Titanic? | ship
st.fastf | {Was} in the Fast & Furious films? | cars fast and furious
st.jurassic | {Does} have to do with the Jurassic Park films? | dinosaurs jurassic world
= Stars: television
st.sitcom | {Has} starred in a sitcom? | comedy series
st.friends | {Was} in the TV show Friends? | friends sitcom
st.theoffice | {Was} in the TV show The Office? | office sitcom
st.got | {Was} in Game of Thrones? | thrones
st.snl | {Was} in the cast of Saturday Night Live? | snl sketch comedy
st.latenight | {Has} hosted a late-night talk show? | tonight show
st.gameshow | {Has} hosted a game show? | quiz show
st.daytalk | {Has} hosted a daytime talk show? | talk show
st.judge | {Has} been a judge on a talent show? | american idol the voice x factor got talent
st.reality | Did {they} become famous on reality TV? | reality show
st.kidstv | {Is} known from a children's TV show? | kids show
st.disneych | Did {they} become famous on the Disney Channel? | disney channel
st.online | Did {they} become famous on the internet? | youtube tiktok social media youtuber influencer
st.gamer | {Is} famous for playing video games online? | streamer twitch gaming
= Stars: sports
st.teamsport | {Does} play a team sport? | team
st.basketball | {Does} play basketball? | nba
st.nfl | {Does} play American football? | nfl football
st.soccer | {Does} play soccer? | football fifa
st.baseball | {Does} play baseball? | mlb
st.hockey | {Does} play ice hockey? | nhl
st.tennis | {Does} play tennis? | racket
st.golf | {Does} play golf? | golfer
st.boxing | {Is} a boxer? | boxing ring
st.wrestling | {Is} a pro wrestler? | wwe wrestling
st.track | {Does} run races or jump, in track and field? | sprinter runner athletics
st.swimming | {Is} a swimmer? | swim pool
st.gymnast | {Is} a gymnast? | gymnastics
st.skisnow | {Does} ski or snowboard? | skiing snowboarding
st.racing | {Does} race cars or motorcycles? | formula 1 nascar driver
st.chessp | {Does} play chess? | chess
st.cricket | {Does} play cricket? | cricket bat
st.olygold | {Has} won an Olympic gold medal? | olympics champion
st.qb | {Is} a quarterback? | nfl
st.worldcup | {Has} won the soccer World Cup? | fifa world cup
st.coach | {Is} known as a coach? | trainer manager
st.dodgers | {Has} played for the Los Angeles Dodgers? | dodgers
st.homerun | {Has} held the record for the most home runs? | home run record slugger
st.lakers | {Has} played for the Los Angeles Lakers? | lakers
st.bulls | {Has} played for the Chicago Bulls? | bulls
st.yankees | {Has} played for the New York Yankees? | yankees
st.realmadrid | {Has} played for Real Madrid? | madrid
st.barca | {Has} played for FC Barcelona? | barcelona barca
st.manutd | {Has} played for Manchester United? | man united
st.tall | {Is} known for being very tall? | height | fuzzy
= Stars: other trades
st.designer | {Does} design clothes? | fashion designer
st.model | {Is} a fashion model? | supermodel catwalk
st.chef | {Is} a chef or a TV cook? | cook kitchen restaurant
st.magician | {Is} a magician? | tricks illusion
st.stunt | {Is} known for daredevil stunts? | stuntman dangerous
st.ballet | {Is} a ballet dancer? | ballet
st.puppet | {Does} work with puppets? | muppets
st.politics | Did {they} also go into politics? | governor senator politician
= Stars: name and fame
st.onename | {Is} known by one name only? | single name
st.stagename | {Does} go by a stage name? | real name nickname
st.sir | {Is} a Sir or a Dame? | knighted british honor
st.fam60 | Did {they} become famous before 1960? | old black and white when
st.fam80 | Did {they} become famous before 1980? | seventies when
st.fam2015 | Did {they} become famous after 2015? | recent new when
> st.beatle : st.inband st.mrock uk
> st.stones : st.inband st.mrock uk
> st.boyband : st.inband
> st.inband : music
> st.guitar : plays
> st.piano : plays
> st.drums : plays
> st.horn : plays
> st.mrock : music
> st.mmetal : music st.mrock
> st.mpop : music
> st.mrap : music
> st.mcountry : music
> st.msoul : music
> st.mjazz : music
> st.mfolk : music
> st.mclassic : music
> st.spanish : sings
> st.bondsong : sings
> st.mdj : music
> st.filmscore : music
> st.korea : asia
> st.basketball : athlete st.teamsport
> st.nfl : athlete st.teamsport us
> st.soccer : athlete st.teamsport
> st.baseball : athlete st.teamsport
> st.hockey : athlete st.teamsport
> st.cricket : athlete st.teamsport
> st.tennis : athlete
> st.golf : athlete
> st.boxing : athlete
> st.wrestling : athlete
> st.track : athlete
> st.swimming : athlete water
> st.gymnast : athlete
> st.skisnow : athlete snow winter
> st.racing : athlete fast
> st.chessp : clever game
> st.qb : st.nfl
> st.lakers : st.basketball
> st.bulls : st.basketball
> st.yankees : st.baseball
> st.realmadrid : st.soccer
> st.barca : st.soccer
> st.manutd : st.soccer
> st.worldcup : st.soccer
> st.olygold : athlete
> st.friends : st.sitcom actor
> st.theoffice : st.sitcom actor
> st.sitcom : tv
> st.got : tv actor
> st.snl : tv comedian
> st.latenight : host tv
> st.gameshow : host tv
> st.daytalk : host tv
> st.judge : tv
> st.reality : tv
> st.kidstv : tv
> st.disneych : disney tv
> st.gamer : st.online game
> st.superrole : film actor
> st.marvel : film
> st.batman : st.superrole
> st.spiderman : st.superrole
> st.joker : film actor
> st.bond : film actor
> st.pirates : film actor
> st.fastf : film actor
> st.silent : film
> st.western : film
> st.horror : film
> st.action : film
> st.romcom : film
> st.godfather : film
> st.producer : music
> st.dodgers : st.baseball
> st.homerun : st.baseball
> st.starwars : film
> st.hpfilm : film
> st.lotr : film
> st.titanic : film
> st.jurassic : film
> st.designer : fashion
> st.model : fashion
> st.chef : food
> st.magician : magic
> st.ballet : dances
`, ents: `
@ person one -old1000 -nature ~liked sings
Louis Armstrong / Satchmo | 4 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair st.horn st.mjazz us film liked catch
Billie Holiday / Lady Day | 2 | woman -old1900 -modern era4 st.fam60 st.fam80 st.mjazz us darkhair ~hat st.stagename
Ella Fitzgerald | 3 | woman -old1900 -modern era4 st.fam60 st.fam80 st.mjazz us darkhair liked ~aged
Frank Sinatra / Ol' Blue Eyes | 5 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair actor st.oscar st.musical st.mjazz ~st.mpop us ~hat ~gang
Bing Crosby | 3 | man -old1900 -modern era4 st.fam60 st.fam80 actor st.oscar st.musical st.mjazz ~st.mpop christmas winter us ~hat ~darkhair
Dean Martin | 3 | man -old1900 -modern era4 st.fam60 st.fam80 tv actor ~comedian ~funny host ~st.mpop ~christmas us darkhair ~gang
Nat King Cole | 3 | man -old1900 -modern era4 st.fam60 st.fam80 st.piano st.mjazz christmas winter us darkhair
Judy Garland | 4 | woman -old1900 -modern era4 st.fam60 st.fam80 actor st.musical st.childstar ~st.oscar us darkhair liked ~st.stagename
Elvis Presley / Elvis / the King of Rock and Roll | 5 | man -old1900 -modern era4 st.fam60 st.fam80 st.guitar st.mrock ~st.mpop ~st.mcountry actor ~st.musical ~dances us darkhair ~st.onename liked ~soldier ~costume
Chuck Berry | 3 | man -old1900 -modern era4 st.fam60 st.fam80 st.guitar st.mrock us darkhair beard
Little Richard | 2 | man -old1900 -modern era4 st.fam60 st.fam80 st.piano st.mrock st.msoul us darkhair beard ~st.stagename ~costume
Buddy Holly | 2 | man -old1900 -modern era4 st.fam60 st.fam80 st.guitar st.mrock st.inband us darkhair glasses
Johnny Cash / the Man in Black | 4 | man -old1900 -modern era4 st.fam60 st.fam80 st.guitar st.mcountry ~st.mrock us darkhair black ~aged
Ray Charles | 3 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair st.piano st.msoul st.mjazz us glasses
Patsy Cline | 3 | woman -old1900 -modern era4 st.fam60 st.fam80 st.mcountry us darkhair
Doris Day | 3 | woman -old1900 -modern era4 st.fam60 st.fam80 -darkhair actor st.romcom st.musical ~st.mpop us blond liked
Edith Piaf | 2 | woman -old1900 -modern era4 st.fam60 st.fam80 fr darkhair st.stagename
Roy Orbison | 3 | man -old1900 -modern era4 ~st.fam60 st.fam80 st.guitar st.mrock ~st.mpop us darkhair glasses ~st.mcountry ~st.inband ~black
@ person one -old1000 -nature ~liked 
Liberace | 2 | man -old1900 -modern era4 st.fam60 st.fam80 tv st.piano ~st.mclassic st.onename costume host us darkhair shiny
Duke Ellington | 2 | man old1900 era3 -modern era4 st.fam60 st.fam80 st.piano st.mjazz st.inband us darkhair beard
Miles Davis | 2 | man -old1900 -modern era4 st.fam60 st.fam80 st.horn st.mjazz us darkhair ~glasses
B.B. King | 2 | man -old1900 -modern era4 st.fam60 st.fam80 ~darkhair sings st.guitar st.mjazz us beard ~bald ~aged
@ person one -old1000 -nature ~liked sings
John Lennon | 5 | man -old1900 -modern era4 st.fam80 darkhair st.beatle st.guitar ~st.piano ~st.oscar glasses ~beard ?violent liked ~writer ~st.piano
Paul McCartney | 5 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.beatle st.guitar st.piano st.sir st.bondsong ~st.oscar ~aged liked
Ringo Starr | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.beatle st.drums ~sings ~st.oscar st.sir st.stagename beard ~glasses ~st.voice ~st.kidstv ~aged ~st.onename
George Harrison | 3 | man -old1900 -modern era4 st.fam80 st.beatle st.guitar ~st.oscar darkhair ~beard ~india
Keith Richards | 3 | man -old1900 -modern era4 st.fam80 ?living -sings st.stones st.guitar st.pirates ~hat ~aged uk darkhair -actor ~film
Mick Jagger | 4 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.stones dances st.sir ~aged
Bob Dylan | 4 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.guitar st.mfolk st.mrock st.oscar ~writer st.stagename us ~aged
Jimi Hendrix | 4 | man -old1900 -modern era4 st.fam80 darkhair st.guitar st.mrock us ~hat ~colorful
Janis Joplin | 2 | woman -old1900 -modern era4 st.fam80 darkhair st.mrock st.mjazz ~st.inband us
Jim Morrison | 3 | man -old1900 -modern era4 st.fam80 st.inband st.mrock ~writer us darkhair
Aretha Franklin / the Queen of Soul | 4 | woman -old1900 -modern era4 st.fam80 st.piano st.msoul us darkhair liked
Diana Ross | 3 | woman -old1900 -modern era4 st.fam80 ?living st.boyband st.msoul st.mpop actor us darkhair
Stevie Wonder | 4 | man -old1900 -modern era4 st.fam80 living darkhair st.piano st.msoul st.childstar st.stagename us glasses ~beard liked ~st.mpop
Marvin Gaye | 2 | man -old1900 -modern era4 st.fam80 darkhair st.msoul us beard ?violent
James Brown / the Godfather of Soul | 3 | man -old1900 -modern era4 st.fam60 st.fam80 dances st.msoul us darkhair
Tina Turner | 3 | woman -old1900 -modern era4 ~st.fam60 st.fam80 ~darkhair dances st.msoul st.mrock st.bondsong st.stagename us ~blond ~st.mpop ~st.inband
Paul Simon | 3 | man -old1900 -modern era4 st.fam80 ?living st.guitar st.mfolk ~st.mpop us darkhair
Joni Mitchell | 2 | woman -old1900 -modern era4 st.fam80 ?living -darkhair st.guitar st.mfolk ~painter canada blond
Cher | 4 | woman -old1900 -modern era4 st.fam80 ?living actor st.oscar st.mpop st.onename ~costume us darkhair ~st.musical ~st.stagename
Tom Jones | 2 | man -old1900 -modern era4 st.fam80 ?living tv st.mpop st.sir st.bondsong st.judge uk darkhair
Barbra Streisand | 3 | woman -old1900 -modern era4 st.fam80 ?living ~darkhair film actor director st.oscar st.musical st.mpop us
Julie Andrews | 3 | woman -old1900 -modern era4 st.fam60 st.fam80 ?living ~darkhair actor st.oscar st.musical disney st.voice st.sir uk ~aged liked -st.voice ~st.voice
Willie Nelson | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.guitar st.mcountry us beard ~hat aged
Dolly Parton | 5 | woman -old1900 -modern era4 st.fam80 ?living -darkhair st.guitar st.mcountry actor business blond us liked ~st.mpop
Carlos Santana | 2 | man -old1900 -modern era4 st.fam80 ?living ~darkhair -sings st.guitar st.mrock ~st.spanish mexico us beard ~hat
Elton John | 5 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.piano st.mpop st.mrock st.sir st.oscar disney glasses costume st.stagename uk liked ~film
David Bowie | 3 | man -old1900 -modern era4 st.fam80 ~darkhair st.mrock actor costume st.stagename ~redhair uk
Freddie Mercury | 5 | man -old1900 -modern era4 st.fam80 st.inband st.mrock st.piano st.stagename beard darkhair uk liked ~costume
Brian May | 2 | man -old1900 -modern era4 st.fam80 ?living -sings st.inband st.mrock st.guitar st.sir ~scientist uk darkhair
Robert Plant | 2 | man -old1900 -modern era4 st.fam80 ?living -darkhair st.inband st.mrock st.mmetal uk blond
Ozzy Osbourne / the Prince of Darkness | 4 | man -old1900 -modern era4 st.fam80 ~tv st.inband st.mmetal st.reality ~glasses ~halloween uk darkhair -st.reality ~st.reality ~st.onename ~us
Bruce Springsteen / the Boss | 4 | man -old1900 -modern era4 st.fam80 ?living st.guitar st.mrock ~st.inband st.oscar us darkhair ~st.inband
Billy Joel / the Piano Man | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.piano st.mpop st.mrock us
Bob Marley | 5 | man -old1900 -modern era4 st.fam80 darkhair st.guitar ~st.inband latin ~hat beard liked st.inband
Stevie Nicks | 3 | woman -old1900 -modern era4 st.fam80 ?living -darkhair st.inband st.mrock us blond
Donna Summer / the Queen of Disco | 2 | woman -old1900 -modern era4 st.fam80 st.mpop st.msoul us darkhair
Gene Simmons | 3 | man -old1900 -modern era4 st.fam80 ?living ~tv st.inband st.mrock st.mmetal st.guitar costume st.reality st.stagename us darkhair -st.reality ~st.reality
Alice Cooper | 1 | man -old1900 -modern era4 st.fam80 ?living st.mrock st.mmetal costume st.stagename ~halloween us darkhair
Steven Tyler | 3 | man -old1900 -modern era4 st.fam80 ?living tv st.inband st.mrock st.judge us darkhair ~st.mmetal
Rod Stewart | 3 | man -old1900 -modern era4 st.fam80 ?living -darkhair st.mrock st.mpop st.sir uk blond
Phil Collins | 3 | man -old1900 -modern era4 ~st.fam80 living ~darkhair st.drums st.inband st.mpop disney st.oscar uk ~bald ~film ~st.mrock
Sting | 3 | man -old1900 -modern era4 ~st.fam80 living ~darkhair st.guitar st.inband st.mrock st.mpop st.onename st.stagename uk ~blond ~bald ~st.mrock
Prince | 4 | man -old1900 -modern era4 st.guitar st.piano dances st.mpop st.msoul st.mrock actor st.oscar st.onename purple ~costume beard us darkhair ~st.inband
Michael Jackson / the King of Pop | 5 | man -old1900 -modern era4 st.fam80 dances st.mpop st.msoul st.childstar ~st.boyband ~hat ~costume ~halloween ~catch us darkhair liked st.inband
Lionel Richie | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair tv st.piano st.inband st.msoul st.mpop st.judge us beard
Olivia Newton-John | 3 | woman -old1900 -modern era4 st.fam80 -darkhair actor st.musical st.mpop aus uk blond st.sir -uk ~uk
Luciano Pavarotti | 3 | man -old1900 -modern era4 st.fam80 st.mclassic it beard darkhair
@ person one -old1000 -nature ~liked sings
Madonna / the Queen of Pop | 5 | woman -old1900 -modern era4 living -darkhair dances st.mpop actor st.musical st.onename ~costume ~fashion us blond st.bondsong
Whitney Houston | 4 | woman -old1900 -modern era4 st.mpop st.msoul actor us darkhair liked
Janet Jackson | 3 | woman -old1900 -modern era4 living dances st.mpop st.msoul actor st.childstar us darkhair
Jon Bon Jovi | 3 | man -old1900 -modern era4 living darkhair st.inband st.mrock ~st.stagename us ~st.mmetal ~st.guitar
Axl Rose | 1 | man -old1900 -modern era4 living -darkhair st.inband st.mrock st.mmetal ~hat st.stagename us redhair
Slash | 3 | man -old1900 -modern era4 living -sings st.guitar st.inband st.mrock st.mmetal hat glasses st.onename st.stagename us ~uk darkhair
Bono | 4 | man -old1900 -modern era4 living darkhair st.inband st.mrock st.onename st.stagename glasses ie ~st.sir
George Michael | 3 | man -old1900 -modern era4 st.inband st.mpop christmas winter ~glasses beard uk darkhair
Cyndi Lauper | 1 | woman -old1900 -modern era4 living darkhair st.mpop ~costume colorful us
Celine Dion | 4 | woman -old1900 -modern era4 living st.mpop st.titanic canada ~fr darkhair ~st.childstar ~film ~us
Kylie Minogue | 2 | woman -old1900 -modern era4 living ~darkhair st.mpop dances ~actor ~tv aus ~blond
Kurt Cobain | 4 | man -old1900 -modern era4 -darkhair st.guitar st.inband st.mrock us blond
Dave Grohl | 2 | man -old1900 -modern era4 living st.drums st.guitar st.inband st.mrock us darkhair beard
Gloria Estefan | 2 | woman -old1900 -modern era4 living st.mpop st.spanish st.inband latin us darkhair
Mariah Carey | 4 | woman -old1900 -modern era4 living ~darkhair tv st.mpop st.msoul christmas winter st.judge us ~blond
MC Hammer | 3 | man -old1900 -modern era4 living darkhair st.mrap dances st.stagename ~st.onename catch us
Snoop Dogg | 4 | man -old1900 -modern era4 living darkhair tv st.mrap actor st.judge ~host st.stagename ~catch beard ~glasses us
Dr. Dre | 2 | man -old1900 -modern era4 living darkhair st.mrap business st.stagename ~beard us st.producer st.inband ~film
Tupac Shakur / 2Pac | 3 | man -old1900 -modern era4 -darkhair st.mrap actor bald ~hat ?violent us
The Notorious B.I.G. / Biggie Smalls | 2 | man -old1900 ~modern era4 darkhair st.mrap st.stagename ?violent us
Jay-Z | 3 | man -old1900 -modern era4 living darkhair st.mrap business st.stagename ~beard us ~st.producer ~st.designer ~sport
Eminem / Slim Shady | 5 | man -old1900 ~modern ~era4 ~era5 living -darkhair st.mrap actor st.oscar st.stagename st.onename ~hat us blond
Queen Latifah | 3 | woman -old1900 -modern era4 living tv st.mrap actor host st.daytalk st.musical st.stagename us darkhair
Britney Spears | 5 | woman -old1900 modern ~era4 living -darkhair dances st.mpop st.disneych ~st.childstar us blond ~st.kidstv ~tv ~actor
Christina Aguilera | 3 | woman -old1900 modern ~era4 ~era5 living -darkhair tv st.mpop st.disneych ~st.spanish st.judge us blond ~st.childstar ~st.kidstv ~tv
Justin Timberlake | 4 | man -old1900 modern ~era4 living ~darkhair dances st.boyband st.mpop actor st.voice st.disneych us ~hat ~st.childstar -st.voice ~st.voice ~st.kidstv ~tv ~blond
Jennifer Lopez / J.Lo | 4 | woman -old1900 -modern ~era4 living darkhair tv dances st.mpop ~st.spanish actor st.romcom st.judge us ~st.voice
Shakira | 4 | woman -old1900 ~modern era4 living ~darkhair tv dances st.mpop st.spanish st.onename st.judge st.voice disney latin ~blond -st.voice ~st.voice ~film
Ricky Martin | 3 | man -old1900 -modern era4 living dances st.mpop st.spanish st.boyband ~actor latin ~us darkhair
Enrique Iglesias | 2 | man -old1900 ~modern era4 living st.mpop st.spanish es ~us darkhair
Selena / Selena Quintanilla | 2 | woman -old1900 -modern era4 st.mpop st.spanish dances st.onename ~mexico us darkhair ?violent liked
Victoria Beckham / Posh Spice | 2 | woman -old1900 ~modern era4 living st.boyband st.mpop st.designer uk darkhair
Gwen Stefani | 3 | woman -old1900 -modern era4 living -darkhair tv st.inband st.mrock st.mpop st.judge us blond
Shania Twain | 3 | woman -old1900 -modern era4 living darkhair st.mcountry st.mpop canada
Garth Brooks | 3 | man -old1900 -modern era4 living darkhair st.guitar st.mcountry hat us ~st.stagename ~st.mpop
Reba McEntire / Reba | 3 | woman -old1900 -modern era4 living -darkhair tv st.mcountry actor st.sitcom st.judge us redhair ~film
George Strait | 3 | man -old1900 -modern era4 ~st.fam80 living ~darkhair st.mcountry st.guitar hat us ~actor ~film ~aged
Alicia Keys | 3 | woman -old1900 modern ~era4 ~era5 living tv st.piano st.msoul st.judge us darkhair st.bondsong
Usher | 3 | man -old1900 ~modern era4 living darkhair tv dances st.msoul st.mpop st.judge st.onename us
Beyoncé / Queen Bey | 5 | woman -old1900 modern ~era4 living ~darkhair dances st.mpop st.msoul ~st.mcountry st.boyband actor ~st.musical st.voice disney st.onename ~hat us ~blond st.musical -st.voice ~st.voice
Andrea Bocelli | 2 | man -old1900 -modern era4 living darkhair st.mclassic ~st.mpop it beard
Yo-Yo Ma | 2 | man -old1900 -modern era4 st.fam80 living -sings plays st.mclassic st.childstar us darkhair liked
@ person one -old1000 -nature ~liked 
Weird Al Yankovic | 2 | man -old1900 -modern era4 living sings plays funny ~comedian ~glasses ~beard us darkhair
@ person one -old1000 -nature ~liked sings
Taylor Swift | 5 | woman -old1900 modern era5 living -darkhair st.guitar st.mpop st.mcountry ~actor us blond liked ~st.musical ~st.childstar ~st.voice
Lady Gaga | 5 | woman -old1900 modern era5 living -darkhair st.piano dances st.mpop actor st.oscar ~st.musical costume st.stagename us blond ~hat
Katy Perry | 4 | woman -old1900 modern era5 living tv st.mpop st.judge st.voice costume st.stagename astronaut us darkhair -st.voice ~st.voice
Rihanna | 5 | woman -old1900 modern era5 living darkhair st.mpop st.msoul st.onename business ~fashion ~actor latin ~st.voice ~st.designer ~us
Justin Bieber | 5 | man -old1900 modern era5 living ~darkhair st.mpop st.childstar ~st.online canada ~us ~blond
Ariana Grande | 5 | woman -old1900 modern era5 living tv st.mpop actor tv st.musical st.judge us darkhair st.sitcom ~st.kidstv
Selena Gomez | 4 | woman -old1900 modern era5 living st.mpop actor st.disneych st.voice ~business us darkhair ~st.spanish ~tv ~st.childstar st.sitcom -st.voice ~st.voice ~st.kidstv -tv tv
Doja Cat | 3 | woman -old1900 modern era5 st.fam2015 living darkhair sings st.mrap st.mpop ~costume st.stagename us ~st.online
Miley Cyrus | 4 | woman -old1900 modern era5 living ~darkhair tv st.mpop ~st.mcountry actor st.disneych st.childstar st.judge us st.sitcom ~st.kidstv ~blond ~costume
Demi Lovato | 3 | woman -old1900 modern era5 living tv st.mpop actor st.disneych us darkhair st.judge ~st.childstar st.sitcom ~st.kidstv ~st.mrock
Hilary Duff | 1 | woman -old1900 modern ~era4 ~era5 living -darkhair actor st.mpop st.disneych st.childstar us blond st.sitcom ~st.kidstv ~era4
Bruno Mars | 4 | man -old1900 modern era5 living dances st.guitar ~st.drums st.mpop st.msoul st.stagename ~hat us darkhair
Ed Sheeran | 4 | man -old1900 modern era5 living -darkhair st.guitar st.mpop uk redhair ~beard
Adele | 4 | woman -old1900 modern era5 living -darkhair st.mpop ~st.msoul st.onename st.bondsong st.oscar uk blond
Harry Styles | 4 | man -old1900 modern era5 living ~tv st.boyband st.mpop ~actor ~fashion ~st.reality uk darkhair
Billie Eilish | 4 | woman -old1900 modern era5 st.fam2015 living st.mpop st.oscar st.bondsong us darkhair ~darkhair colorful
Olivia Rodrigo | 3 | woman -old1900 modern era5 st.fam2015 living st.mpop ~st.mrock st.guitar actor st.disneych us darkhair ~st.childstar ~st.sitcom ~st.kidstv
Dua Lipa | 3 | woman -old1900 modern era5 st.fam2015 living dances st.mpop ~actor uk darkhair
Sabrina Carpenter | 3 | woman -old1900 modern era5 st.fam2015 living -darkhair st.mpop actor st.disneych us blond ~st.childstar st.sitcom ~st.kidstv
Chappell Roan | 2 | woman -old1900 modern era5 st.fam2015 living -darkhair st.mpop costume st.stagename us redhair
SZA | 2 | woman -old1900 modern era5 st.fam2015 living darkhair st.msoul st.stagename st.onename us
The Weeknd | 3 | man -old1900 modern era5 living st.msoul st.mpop st.stagename ~beard canada darkhair ~us
Shawn Mendes | 1 | man -old1900 modern era5 ~st.fam2015 living st.guitar st.mpop st.online canada darkhair
Lizzo | 2 | woman -old1900 modern era5 st.fam2015 living plays st.mpop st.msoul st.onename st.stagename us darkhair ~st.mrap
Pink | 3 | woman -old1900 ~modern ~era4 ~era5 living -darkhair st.mpop st.mrock st.onename st.stagename ~st.stunt us blond
Lana Del Rey | 1 | woman -old1900 modern era5 living st.mpop st.stagename us darkhair
Avril Lavigne | 3 | woman -old1900 modern ~era5 living -darkhair st.mrock st.mpop canada blond
Kelly Clarkson | 3 | woman -old1900 modern ~era5 living -darkhair tv st.mpop st.reality st.daytalk st.judge ~christmas us blond liked
Carrie Underwood | 3 | woman -old1900 modern era5 living -darkhair tv st.mcountry st.reality st.judge us blond
Michael Bublé | 3 | man -old1900 ~modern era5 living tv st.mjazz st.mpop christmas winter canada darkhair st.judge
Amy Winehouse | 3 | woman -old1900 modern era5 st.msoul st.mjazz uk darkhair
Chris Martin | 3 | man -old1900 ~modern ~era4 ~era5 living darkhair st.piano st.guitar st.inband st.mrock st.mpop uk -st.guitar ~st.guitar
Adam Levine | 3 | man -old1900 ~modern ~era5 living tv st.guitar st.inband st.mpop st.judge us darkhair
Nick Jonas | 3 | man -old1900 modern era5 living tv st.boyband st.mpop st.disneych st.judge actor us darkhair
John Legend | 3 | man -old1900 ~modern era5 living -darkhair tv st.piano st.msoul st.judge st.oscar st.stagename us bald
Pharrell Williams | 3 | man -old1900 ~modern era5 living darkhair tv st.mpop st.mrap st.msoul st.judge hat ~fashion us st.producer
Jungkook | 2 | man -old1900 modern era5 living dances st.boyband st.mpop st.onename st.korea darkhair
Psy | 3 | man -old1900 ~modern era5 living darkhair dances st.mpop st.mrap st.onename st.stagename st.korea ~glasses -st.mrap ~st.mrap
Morgan Wallen | 2 | man -old1900 modern era5 st.fam2015 living darkhair ~tv st.mcountry ~st.reality ~hat ~beard us
Blake Shelton | 3 | man -old1900 ~modern ~era4 ~era5 living darkhair tv st.mcountry st.judge us ~st.guitar
Idina Menzel | 2 | woman -old1900 -modern era4 living actor st.musical st.voice disney us darkhair
@ person one -old1000 -nature ~liked sings st.mrap
Kanye West / Ye | 4 | man -old1900 ~modern era5 living darkhair ~st.designer ~st.stagename ~glasses us st.producer ~st.onename ~beard
Nicki Minaj | 3 | woman -old1900 modern era5 living darkhair tv st.judge st.voice st.stagename ~costume ~pink ~latin us -st.voice ~st.voice
Drake | 4 | man -old1900 modern era5 living actor tv st.onename beard canada darkhair ~st.mpop ~st.stagename ~film ~us
Kendrick Lamar | 3 | man -old1900 modern era5 living darkhair ~beard us
Travis Scott | 2 | man -old1900 modern era5 st.fam2015 living darkhair st.stagename ~game us ~st.producer ~beard ~hat
Cardi B | 3 | woman -old1900 modern era5 st.fam2015 living darkhair tv st.reality st.stagename us ~st.fastf
Post Malone | 3 | man -old1900 modern era5 ~st.fam2015 living darkhair st.mpop ~st.guitar st.stagename beard us -st.mrap ~st.mrap
Lil Nas X | 2 | man -old1900 modern era5 st.fam2015 living darkhair ~st.mcountry st.stagename ~costume us ~st.online ~colorful ~dances
Pitbull / Mr. Worldwide | 3 | man -old1900 modern era5 living -darkhair st.mpop st.spanish st.stagename st.onename catch bald glasses us
Bad Bunny | 4 | man -old1900 modern era5 st.fam2015 living darkhair st.spanish actor ~st.wrestling st.stagename ~beard latin ~us -st.mrap ~st.mrap ~hat
50 Cent | 3 | man -old1900 ~modern era5 living -darkhair actor st.stagename bald us
Lin-Manuel Miranda | 3 | man -old1900 modern era5 ~st.fam2015 living -st.mrap ~st.mrap actor st.musical disney ~writer ~beard us darkhair ~st.voice
@ person one -old1000 -nature ~liked 
Marshmello | 3 | man -old1900 modern era5 ~st.fam2015 living darkhair st.mdj costume hat st.onename st.stagename ~game party us ~st.producer
John Williams | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.filmscore st.piano st.mclassic st.oscar st.starwars st.hpfilm st.jurassic beard aged us
Hans Zimmer | 2 | man -old1900 -modern era4 living darkhair st.filmscore st.piano st.oscar disney de us ~st.mclassic
@ person one -old1000 -nature ~liked actor
Charlie Chaplin / the Little Tramp | 5 | man old1900 era3 -modern era4 st.fam60 st.fam80 funny film director comedian st.silent st.oscar st.sir hat beard ~costume uk us darkhair liked
Buster Keaton | 2 | man old1900 era3 -modern era4 st.fam60 st.fam80 funny film director comedian st.silent st.stunt ~st.oscar hat us darkhair
Stan Laurel | 2 | man old1900 era3 -modern era4 st.fam60 st.fam80 ~darkhair funny comedian st.silent ~st.oscar hat gang uk us -uk ~uk ~blond
Oliver Hardy | 2 | man old1900 era3 -modern era4 st.fam60 st.fam80 funny comedian st.silent hat beard gang us darkhair
Groucho Marx | 2 | man old1900 era3 -modern era4 st.fam60 st.fam80 funny comedian st.gameshow ~st.oscar glasses beard gang catch us darkhair
Clark Gable | 3 | man -old1900 -modern era4 st.fam60 st.fam80 st.oscar beard us darkhair ~soldier
Humphrey Bogart | 3 | man old1900 era3 -modern era4 st.fam60 st.fam80 st.oscar ~hat us darkhair
Cary Grant | 3 | man -old1900 -modern era4 st.fam60 st.fam80 ~st.romcom ~st.oscar ~st.stagename uk us darkhair -uk ~uk
James Stewart / Jimmy Stewart | 3 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair st.oscar ~st.western ~christmas us ~soldier
John Wayne / the Duke | 4 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair st.western st.oscar hat ~st.stagename us
Katharine Hepburn | 2 | woman -old1900 -modern era4 st.fam60 st.fam80 darkhair st.oscar us
Audrey Hepburn | 4 | woman -old1900 -modern era4 st.fam60 st.fam80 st.oscar ~st.musical ~fashion uk ~nl darkhair liked ~st.romcom -uk ~uk
Marilyn Monroe | 5 | woman -old1900 -modern era4 st.fam60 st.fam80 -darkhair ~sings ~st.musical ~st.romcom ~st.model ~fashion st.stagename us blond liked
Elizabeth Taylor | 3 | woman -old1900 -modern era4 st.fam60 st.fam80 st.oscar st.childstar st.sir uk us darkhair -uk ~uk
Grace Kelly | 3 | woman -old1900 -modern era4 st.fam60 st.fam80 -darkhair st.oscar royal us blond
Shirley Temple | 3 | woman -old1900 -modern era4 st.fam60 st.fam80 -darkhair st.childstar sings dances st.musical ~st.oscar ~st.politics us ~blond liked cute -blond blond
Fred Astaire | 3 | man old1900 era3 -modern era4 st.fam60 st.fam80 darkhair dances st.musical ~sings ~st.oscar hat us
Gene Kelly | 3 | man -old1900 -modern era4 st.fam60 st.fam80 film dances st.musical ~sings director ~st.oscar us darkhair
Ginger Rogers | 2 | woman -old1900 -modern era4 st.fam60 st.fam80 -darkhair ~music dances st.musical st.oscar us blond
Bela Lugosi | 1 | man old1900 era3 -modern era4 st.fam60 st.fam80 st.horror halloween russia us darkhair scary
Boris Karloff | 1 | man old1900 era3 -modern era4 st.fam60 st.fam80 darkhair st.horror halloween st.voice ~christmas uk us scary -st.voice ~st.voice ~st.stagename
Marlon Brando | 3 | man -old1900 -modern era4 st.fam60 st.fam80 st.oscar us darkhair st.godfather ~crime
James Dean | 3 | man -old1900 -modern era4 st.fam60 st.fam80 ~darkhair us ~st.racing ~blond
Paul Newman | 3 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair st.oscar ~st.racing ~st.western ~business ~food us
Sidney Poitier | 2 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair st.oscar ~director us ~latin ~school
Charlton Heston | 1 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair st.oscar us ~faith ~beard -beard ~st.western ~space
Sophia Loren | 1 | woman -old1900 -modern era4 st.fam60 st.fam80 ?living st.oscar it darkhair ~aged
Brigitte Bardot | 1 | woman -old1900 -modern era4 st.fam60 st.fam80 ?living -darkhair ~st.model ~sings fr blond
Dick Van Dyke | 3 | man -old1900 -modern era4 ~st.fam60 st.fam80 ?living ~darkhair funny comedian dances ~sings st.musical disney st.sitcom aged us liked
Lucille Ball | 4 | woman -old1900 -modern era4 st.fam60 st.fam80 -darkhair funny comedian st.sitcom ~business us redhair liked
Betty White | 4 | woman -old1900 -modern era4 st.fam60 st.fam80 ~darkhair ~tv funny comedian st.sitcom tv ~st.gameshow ~host aged us ~blond liked
Bob Hope | 3 | man -old1900 -modern era4 st.fam60 st.fam80 ~darkhair tv funny comedian host ~st.oscar ~st.sir ~st.golf uk us ~aged -uk ~uk
Sean Connery | 4 | man -old1900 -modern era4 st.fam80 st.bond st.oscar st.sir ~beard ~bald uk darkhair ~st.action
Roger Moore | 2 | man -old1900 -modern era4 st.fam80 darkhair st.bond tv st.sir uk ~st.action
Michael Caine | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.oscar st.sir glasses ~st.stagename aged uk
Leslie Nielsen | 1 | man -old1900 -modern era4 ~st.fam80 ~darkhair funny comedian ~aged canada us
Gene Wilder | 2 | man -old1900 -modern era4 st.fam80 ~darkhair funny comedian ~hat us ~blond
Jack Nicholson | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.oscar st.joker st.horror ~glasses us ~aged
Robert De Niro | 3 | man -old1900 -modern era4 st.fam80 ?living st.oscar ~director us darkhair ~aged st.godfather ~crime ~funny ~st.voice ~st.romcom
Al Pacino | 3 | man -old1900 -modern era4 st.fam80 ?living st.oscar us darkhair ~aged st.godfather ~crime ~catch
Robert Redford | 2 | man -old1900 -modern era4 st.fam80 -darkhair film director st.oscar ~st.western us blond
Clint Eastwood | 4 | man -old1900 -modern era4 ~st.fam60 st.fam80 ?living ~darkhair film director st.oscar st.western st.action ~hat ~catch ~st.politics aged us
Mel Brooks | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair funny film director comedian ~writer st.oscar ~st.voice ~glasses aged us -st.voice ~st.voice
William Shatner | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.startrek tv astronaut space ~sings aged canada us
Leonard Nimoy | 2 | man -old1900 -modern era4 st.fam80 st.startrek tv space us darkhair
Sylvester Stallone / Sly | 4 | man -old1900 -modern era4 st.fam80 ?living film st.action ~st.boxing director ~writer strong ~catch us darkhair
Arnold Schwarzenegger / Arnie | 5 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.action strong ~athlete st.politics ~rule catch ~aged de us
@ person one -old1000 -nature ~liked director
Alfred Hitchcock / Hitch | 4 | man old1900 era3 -modern era4 st.fam60 st.fam80 ~darkhair tv film ~st.oscar host tv ~st.horror ~scary st.sir ~bald uk us
Steven Spielberg | 5 | man -old1900 -modern era4 st.fam80 ?living ~darkhair film st.oscar st.jurassic beard glasses ~aged us st.jurassic ~space
George Lucas | 4 | man -old1900 -modern era4 st.fam80 ?living ~darkhair film st.starwars ~st.oscar ~business beard ~glasses us
James Cameron | 3 | man -old1900 -modern era4 living darkhair film st.oscar st.titanic ~explorer ~sea ~beard canada us
Martin Scorsese | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair film st.oscar glasses ~aged us ~crime
Quentin Tarantino | 3 | man -old1900 -modern era4 living film ~actor ~writer st.oscar us darkhair st.oscar ~writer ~actor ~st.western ~st.martial
Christopher Nolan | 2 | man -old1900 -modern ~era4 ~era5 living darkhair film st.oscar uk us
Tim Burton | 3 | man -old1900 -modern era4 living film ~disney ~halloween us darkhair
Peter Jackson | 1 | man -old1900 -modern era4 living darkhair film st.oscar st.lotr beard glasses aus ~st.sir
Hayao Miyazaki | 2 | man -old1900 -modern era4 ?living ~darkhair film ~anime st.oscar ~painter glasses beard aged japan
@ person one -old1000 -nature ~liked 
Jim Henson | 3 | man -old1900 -modern era4 st.fam80 film st.puppet st.kidstv director st.voice beard us darkhair liked
@ person one -old1000 -nature ~liked actor
Tom Hanks | 5 | man -old1900 -modern era4 living darkhair st.oscar st.voice ~disney ~st.romcom us liked
Tom Cruise | 5 | man -old1900 -modern era4 living st.action st.stunt ~st.oscar ~st.stagename us darkhair
Brad Pitt | 5 | man -old1900 -modern era4 living -darkhair st.oscar ~st.racing us blond ~st.voice
Leonardo DiCaprio / Leo | 5 | man -old1900 ~modern era4 living ~darkhair st.oscar st.titanic ~nature us ~blond
Johnny Depp | 5 | man -old1900 -modern era4 living st.pirates ~tv ~st.guitar ~hat ~beard ~costume us darkhair ~st.musical
Keanu Reeves | 5 | man -old1900 -modern era4 living st.action ~st.martial st.voice ~beard canada darkhair liked -st.voice ~st.voice ~us
Will Smith / the Fresh Prince | 5 | man -old1900 -modern era4 living darkhair st.oscar st.mrap sings st.sitcom ~st.action st.voice ~disney ~funny us ~st.musical ~st.superrole -st.voice ~st.voice
Denzel Washington | 4 | man -old1900 -modern era4 ~st.fam80 living darkhair st.oscar ~director ~st.action us ~beard
Morgan Freeman | 4 | man -old1900 -modern era4 ?living ~darkhair st.oscar ~st.voice ~beard aged us liked ~st.voice ~st.kidstv
James Earl Jones | 2 | man -old1900 -modern era4 st.fam80 ~darkhair ~st.oscar st.voice st.starwars disney ~beard us ~aged
Samuel L. Jackson | 3 | man -old1900 -modern era4 ?living ~darkhair st.marvel st.starwars ~st.action ~st.oscar ~bald ~glasses ~hat ~catch us
Harrison Ford | 5 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.starwars st.action st.marvel ~hat ~aged us ~st.voice
Mark Hamill | 3 | man -old1900 -modern era4 st.fam80 living ~darkhair st.starwars st.voice ~st.joker ~comic us ~blond
Carrie Fisher | 3 | woman -old1900 -modern era4 st.fam80 st.starwars writer us darkhair
Robin Williams | 5 | man -old1900 -modern era4 ~st.fam80 darkhair funny comedian st.oscar st.voice disney st.sitcom us liked
Jim Carrey | 5 | man -old1900 -modern era4 living funny comedian ~tv st.voice christmas ~catch canada us darkhair -st.voice ~st.voice ~costume
Eddie Murphy | 4 | man -old1900 -modern era4 ~st.fam80 living darkhair funny comedian st.snl st.voice ~disney us ~st.action ~sings ~costume
Adam Sandler | 4 | man -old1900 -modern era4 living darkhair funny comedian st.snl st.voice ~sings us ~st.golf ~st.romcom -st.voice ~st.voice
Will Ferrell | 4 | man -old1900 -modern era4 living funny comedian st.snl christmas us ~st.voice ~darkhair
Steve Martin | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair funny comedian plays ~writer ~st.oscar ~aged us ~music
Bill Murray | 3 | man -old1900 -modern era4 st.fam80 living funny comedian st.snl us ~st.voice ~st.voice ~darkhair
Mike Myers | 3 | man -old1900 -modern era4 living darkhair funny comedian st.snl st.voice ~costume canada us ~glasses
Rowan Atkinson / Mr. Bean | 3 | man -old1900 -modern era4 living funny comedian tv uk darkhair ~st.voice
John Cleese | 1 | man -old1900 -modern era4 st.fam80 ?living ~darkhair funny comedian ~writer tv ~gang uk ~aged ~st.voice
Sacha Baron Cohen | 1 | man -old1900 -modern ~era4 ~era5 living funny comedian costume st.voice uk darkhair -st.voice ~st.voice
John Krasinski | 2 | man -old1900 ~modern era5 living film st.theoffice director ~st.horror us darkhair
Steve Carell | 3 | man -old1900 -modern era5 living darkhair funny comedian st.theoffice st.voice us
Jennifer Aniston | 5 | woman -old1900 -modern era4 living -darkhair st.friends st.romcom us blond
Courteney Cox | 3 | woman -old1900 -modern era4 living st.friends ~st.horror us darkhair
Lisa Kudrow | 3 | woman -old1900 -modern era4 living -darkhair st.friends us blond ~st.guitar ~sings ~st.voice
Matt LeBlanc | 3 | man -old1900 -modern era4 living ~tv st.friends catch ~host us darkhair
Matthew Perry | 2 | man -old1900 -modern era4 darkhair st.friends canada us -canada ~canada
David Schwimmer | 3 | man -old1900 -modern era4 living st.friends st.voice us darkhair -st.voice ~st.voice ~director ~st.voice
Jerry Seinfeld | 3 | man -old1900 -modern era4 living funny comedian st.sitcom us darkhair
Julia Louis-Dreyfus | 3 | woman -old1900 -modern era4 living funny comedian st.snl st.sitcom st.marvel us darkhair
Tim Allen | 3 | man -old1900 -modern era4 living darkhair funny comedian st.sitcom st.voice ~disney christmas us
Danny DeVito | 3 | man -old1900 -modern era4 ~st.fam80 ?living -darkhair funny film comedian director st.sitcom st.voice ~disney bald us -st.voice ~st.voice
Michael J. Fox | 3 | man -old1900 -modern era4 living darkhair st.sitcom ~st.oscar canada us
Bryan Cranston | 2 | man -old1900 -modern era4 living ~darkhair tv ~st.sitcom ~bald ~beard us st.sitcom
Sofía Vergara | 3 | woman -old1900 ~modern era4 living tv st.sitcom st.judge latin darkhair ~us
Sarah Jessica Parker | 3 | woman -old1900 -modern ~era4 living -darkhair tv ~fashion ~halloween us blond
Jennifer Lawrence | 3 | woman -old1900 modern era5 living -darkhair st.oscar st.marvel us blond ~st.superrole
Emma Stone | 3 | woman -old1900 modern era5 living ~darkhair st.oscar st.musical ~redhair us ~st.voice ~st.marvel
Emma Watson | 4 | woman -old1900 modern ~era4 ~era5 living st.hpfilm st.childstar ~magic ~disney uk darkhair ~st.musical ~darkhair
Daniel Radcliffe | 4 | man -old1900 modern ~era4 ~era5 living st.hpfilm st.childstar ~magic ~glasses uk darkhair
Rupert Grint | 2 | man -old1900 modern ~era4 ~era5 living -darkhair st.hpfilm st.childstar ~magic uk redhair
Alan Rickman | 2 | man -old1900 -modern era4 st.hpfilm ~magic uk darkhair
Maggie Smith | 2 | woman -old1900 -modern era4 st.fam80 ~darkhair st.hpfilm st.oscar ~magic st.sir ~tv aged uk
Elijah Wood | 3 | man -old1900 modern era4 living st.lotr st.childstar us darkhair ~st.voice
Ian McKellen | 3 | man -old1900 -modern ~era4 ~era5 ?living ~darkhair st.lotr st.marvel ~magic st.sir ~beard aged uk
Orlando Bloom | 3 | man -old1900 ~modern ~era4 ~era5 living st.lotr st.pirates uk darkhair
Cate Blanchett | 2 | woman -old1900 -modern ~era4 living -darkhair st.oscar st.lotr st.marvel aus blond
Christopher Lee | 1 | man -old1900 -modern era4 ~st.fam60 st.fam80 ~darkhair st.horror st.lotr st.starwars ~st.bond st.sir ~sings ~scary uk ~aged -st.bond
Keira Knightley | 2 | woman -old1900 modern ~era5 living st.pirates ~st.starwars uk darkhair
Kate Winslet | 3 | woman -old1900 ~modern era4 living ~darkhair st.oscar st.titanic uk ~blond
Meryl Streep | 4 | woman -old1900 -modern era4 ~st.fam80 ?living -darkhair st.oscar st.musical us blond
Julia Roberts | 4 | woman -old1900 -modern era4 living ~darkhair st.oscar st.romcom us ~redhair ~st.voice
Sandra Bullock | 4 | woman -old1900 -modern era4 living st.oscar st.romcom ~st.action ~space us darkhair ~st.voice ~wheels
Nicole Kidman | 3 | woman -old1900 -modern era4 living ~darkhair st.oscar st.musical aus us ~redhair ~blond
Angelina Jolie | 4 | woman -old1900 ~modern ~era4 living st.oscar ~st.action ~director st.voice disney us darkhair -st.voice ~st.voice ~st.marvel
Scarlett Johansson | 4 | woman -old1900 modern era4 living ~darkhair st.marvel st.superrole st.jurassic ~st.action st.voice us ~blond -st.voice ~st.voice
Natalie Portman | 3 | woman -old1900 modern era4 living st.oscar st.starwars st.marvel ~st.childstar ~st.ballet ~mideast us darkhair
Gal Gadot | 3 | woman -old1900 modern era5 ~st.fam2015 living st.superrole st.fastf ~st.model mideast darkhair ~st.action
Margot Robbie | 4 | woman -old1900 modern era5 living -darkhair ~st.superrole ~pink aus blond
Zendaya | 4 | woman -old1900 modern era5 living ~sings ~dances st.disneych tv st.onename ~fashion us darkhair st.musical st.marvel ~st.childstar ~st.sitcom ~st.kidstv
Tom Holland | 4 | man -old1900 modern era5 ~st.fam2015 living st.spiderman st.marvel ~dances uk darkhair ~st.voice
Tobey Maguire | 2 | man -old1900 ~modern ~era5 living darkhair st.spiderman st.marvel us ~st.childstar
Andrew Garfield | 1 | man -old1900 modern era5 living st.spiderman st.marvel ~st.musical us uk darkhair -uk ~uk
Robert Downey Jr. | 4 | man -old1900 -modern era4 living st.marvel st.superrole st.oscar ~st.snl beard ~glasses us darkhair
Chris Evans | 3 | man -old1900 modern era5 living ~darkhair st.marvel st.superrole st.voice ~beard us -st.voice ~st.voice ~blond
Chris Hemsworth | 3 | man -old1900 modern era5 living -darkhair st.marvel st.superrole ~st.action strong ~beard aus blond ~st.voice
Chris Pratt | 3 | man -old1900 ~modern era5 living darkhair st.marvel st.superrole st.jurassic st.voice st.sitcom ~game us ~st.action
Benedict Cumberbatch | 3 | man -old1900 ~modern era5 living darkhair st.marvel st.superrole tv ~detective st.voice ~christmas ~magic uk -st.voice ~st.voice
Chadwick Boseman | 3 | man -old1900 ~modern era5 darkhair st.marvel st.superrole us
Ryan Reynolds | 4 | man -old1900 ~modern ~era4 ~era5 living darkhair funny st.marvel st.superrole ~comedian ~business ~st.voice canada us ~st.romcom -st.voice ~st.voice
Hugh Jackman | 4 | man -old1900 -modern ~era4 ~era5 living darkhair ~tv st.marvel st.superrole st.musical ~sings ~dances ~host aus beard ~st.voice -beard ~beard
Christian Bale | 3 | man -old1900 ~modern era4 living st.batman st.oscar st.childstar ~st.marvel uk darkhair
Ben Affleck | 3 | man -old1900 ~modern ~era4 living film st.batman director st.oscar us darkhair ~beard
Matt Damon | 3 | man -old1900 -modern ~era4 living st.oscar ~st.action ~space us ~writer ~st.voice ~darkhair
George Clooney | 4 | man -old1900 -modern era4 living darkhair st.batman st.oscar ~director tv ~beard us ~st.voice
Robert Pattinson | 3 | man -old1900 modern era5 living st.batman st.hpfilm uk darkhair
Henry Cavill | 2 | man -old1900 modern era5 living st.superrole tv uk darkhair ~st.action
Christopher Reeve | 2 | man -old1900 -modern era4 ~st.fam80 st.superrole us darkhair
Jason Momoa | 3 | man -old1900 ~modern ~era4 ~era5 living st.superrole st.got tv ~game strong beard us darkhair ~st.action
Ryan Gosling | 3 | man -old1900 modern era4 living -darkhair st.disneych st.musical ~pink canada us blond ~st.childstar ~st.kidstv ~tv
Heath Ledger | 3 | man -old1900 ~modern ~era4 ~era5 -darkhair st.joker st.oscar aus blond
Joaquin Phoenix | 1 | man -old1900 ~modern era4 living darkhair st.joker st.oscar ~beard us
Hugh Grant | 3 | man -old1900 -modern era4 living st.romcom uk darkhair
Matthew McConaughey | 3 | man -old1900 -modern era4 living ~darkhair st.oscar ~st.romcom catch us ~st.voice ~blond
Reese Witherspoon | 3 | woman -old1900 ~modern era4 living -darkhair st.oscar ~st.romcom ~business us blond ~st.voice
Drew Barrymore | 3 | woman -old1900 ~modern era4 living -darkhair st.childstar st.daytalk st.romcom us blond
Cameron Diaz | 3 | woman -old1900 ~modern era4 living -darkhair ~st.romcom st.voice us blond ~st.action ~st.model
Meg Ryan | 3 | woman -old1900 -modern era4 living -darkhair st.romcom us blond
Anne Hathaway | 3 | woman -old1900 modern ~era4 ~era5 living st.oscar st.musical ~disney ~fashion us darkhair
Halle Berry | 3 | woman -old1900 -modern era4 living darkhair st.oscar ~st.bond st.marvel us ~st.superrole -st.bond
Whoopi Goldberg | 3 | woman -old1900 -modern era4 living darkhair funny comedian st.oscar st.daytalk st.voice disney st.stagename us -st.voice ~st.voice ~st.startrek
Jamie Foxx | 3 | man -old1900 -modern era4 living darkhair funny comedian sings st.oscar st.voice ~st.stagename us -st.voice ~st.voice st.marvel
Kevin Hart | 4 | man -old1900 ~modern ~era4 ~era5 living ~darkhair funny comedian st.voice ~bald us -st.voice ~st.voice
Chris Rock | 3 | man -old1900 -modern era4 living darkhair ~tv funny comedian st.snl st.voice us ~host ~host
Kevin Costner | 2 | man -old1900 -modern era4 living film director st.oscar st.western tv us ~darkhair
Bruce Willis | 4 | man -old1900 -modern era4 ?living -darkhair st.action ~christmas tv bald us ~st.voice
Jackie Chan | 5 | man -old1900 -modern era4 ~st.fam80 living ~war st.action st.martial st.stunt ~comedian ~funny st.voice ~director ~st.oscar ~sings china darkhair liked -st.voice ~st.voice ~us
Bruce Lee | 4 | man -old1900 -modern era4 st.fam80 ~war st.action st.martial strong fast ~thinker china us darkhair
Chuck Norris | 3 | man -old1900 -modern era4 st.fam80 ?living ~darkhair ~war st.action st.martial tv beard ~catch ~redhair us
Jason Statham | 3 | man -old1900 -modern ~era4 living -darkhair st.action st.fastf ~st.martial bald ~beard uk
Vin Diesel | 4 | man -old1900 -modern ~era4 living -darkhair st.action st.fastf st.voice st.marvel st.stagename bald ~catch us -st.voice ~st.voice
Paul Walker | 2 | man -old1900 ~modern ~era4 ~era5 -darkhair st.action st.fastf ~st.racing us blond
Charlize Theron | 1 | woman -old1900 ~modern ~era4 living -darkhair st.oscar st.fastf ~st.action africa blond ~us
Nicolas Cage | 2 | man -old1900 -modern era4 living st.oscar ~st.action ~st.voice ~st.stagename us darkhair ~st.voice ~st.superrole st.stagename ~st.voice
Mel Gibson | 2 | man -old1900 -modern era4 ~st.fam80 living darkhair film st.action director st.oscar aus us ~st.western
Liam Neeson | 2 | man -old1900 -modern era4 living darkhair st.action st.starwars st.voice ie -st.voice ~st.voice
Jeff Goldblum | 1 | man -old1900 -modern era4 living st.jurassic st.marvel st.musical st.piano ~glasses us darkhair ~music
Ben Stiller | 3 | man -old1900 -modern era4 living funny film comedian director us darkhair st.voice
Jack Black | 3 | man -old1900 -modern era4 living funny comedian sings st.inband st.mrock st.voice ~game us darkhair ~st.guitar ~plays
Melissa McCarthy | 2 | woman -old1900 -modern ~era4 ~era5 living ~darkhair funny comedian st.sitcom disney us ~blond
Tina Fey | 3 | woman -old1900 -modern ~era4 living funny comedian st.snl ~writer st.sitcom ~glasses us darkhair ~st.voice
Amy Poehler | 3 | woman -old1900 -modern ~era4 ~era5 living -darkhair funny comedian st.snl st.sitcom st.voice us blond -st.voice ~st.voice
Kristen Bell | 2 | woman -old1900 modern era5 living -darkhair st.voice disney tv ~sings us blond
Jamie Lee Curtis | 3 | woman -old1900 -modern era4 ~st.fam80 living darkhair st.horror halloween st.oscar ~disney us
Millie Bobby Brown | 2 | woman -old1900 modern era5 ~st.fam2015 living tv st.childstar uk darkhair
Jenna Ortega | 3 | woman -old1900 modern era5 st.fam2015 living tv st.disneych ~st.horror ~halloween ~dances us darkhair ~st.childstar ~st.sitcom ~st.kidstv
Timothée Chalamet | 3 | man -old1900 modern era5 st.fam2015 living ~sings ~fr us darkhair
Pedro Pascal | 3 | man -old1900 ~modern era5 st.fam2015 living tv st.starwars st.got st.marvel ~game beard latin us darkhair
Zac Efron | 3 | man -old1900 modern era5 living sings dances st.disneych st.musical us darkhair
John Travolta | 3 | man -old1900 -modern era4 st.fam80 living actor st.musical dances ~sings ~st.action us darkhair
Patrick Swayze | 2 | man -old1900 -modern era4 darkhair ~music actor dances ~st.romcom us
Macaulay Culkin | 3 | man -old1900 modern era4 living -darkhair st.childstar christmas us blond
Ewan McGregor | 1 | man -old1900 -modern era4 living darkhair st.starwars st.musical ~beard uk
Emilia Clarke | 1 | woman -old1900 modern era5 living st.got st.starwars ~blond uk darkhair
Peter Dinklage | 1 | man -old1900 -modern era5 living darkhair st.got ~beard us
Idris Elba | 1 | man -old1900 ~modern ~era5 living darkhair tv st.marvel st.voice ~st.mdj ~beard uk -st.voice ~st.voice
Daniel Craig | 4 | man -old1900 -modern era4 living -darkhair st.bond uk blond st.action
Pierce Brosnan | 2 | man -old1900 -modern era4 living st.bond tv ~st.musical ie darkhair ~st.action
Michelle Yeoh | 1 | woman -old1900 -modern era4 living ~war st.oscar st.martial st.action ~st.bond ~st.musical asia ~china darkhair -st.bond ~st.marvel
Antonio Banderas | 1 | man -old1900 -modern era4 living st.voice es darkhair
Anthony Hopkins | 3 | man -old1900 -modern era4 ?living ~darkhair st.oscar st.marvel ~st.horror ~scary st.sir ~aged uk
Patrick Stewart | 2 | man -old1900 -modern era4 ?living -darkhair st.startrek st.marvel ~space st.sir bald ~aged uk ~st.voice ~st.superrole
Judi Dench | 2 | woman -old1900 -modern era4 ?living ~darkhair st.oscar ~st.bond st.sir aged uk -st.bond
Helen Mirren | 2 | woman -old1900 -modern era4 ?living ~darkhair st.oscar st.fastf st.sir ~aged uk ~blond ~st.voice ~st.fastf
Shah Rukh Khan / SRK | 2 | man -old1900 -modern era4 living ~dances india darkhair
Priyanka Chopra | 2 | woman -old1900 modern ~era4 ~era5 living ~sings ~st.model tv india us darkhair
Mr. T | 3 | man -old1900 -modern era4 living ~darkhair tv ~st.wrestling catch beard gold ~bald strong st.stagename us
@ person one -old1000 -nature ~liked host
Oprah Winfrey / Oprah | 5 | woman -old1900 -modern era4 living tv st.daytalk ~actor business ~read us darkhair liked ~st.onename
Ellen DeGeneres / Ellen | 4 | woman -old1900 -modern era4 living -darkhair tv funny st.daytalk comedian st.sitcom st.voice disney ~dances us blond ~st.onename ~actor
Johnny Carson | 2 | man -old1900 -modern era4 st.fam80 darkhair tv funny st.latenight comedian us
David Letterman | 3 | man -old1900 -modern era4 ?living ~darkhair tv funny st.latenight comedian ~beard ~glasses us
Jay Leno | 2 | man -old1900 -modern era4 living darkhair tv funny st.latenight comedian ~st.racing us -st.racing ~wheels
Conan O'Brien | 3 | man -old1900 -modern era4 living -darkhair tv funny st.latenight comedian ~writer ~st.tall us redhair
Jimmy Fallon | 3 | man -old1900 ~modern ~era4 living tv funny st.latenight comedian st.snl ~sings us darkhair
Jimmy Kimmel | 2 | man -old1900 -modern era5 living tv funny st.latenight comedian ~glasses us darkhair st.gameshow ~beard
Stephen Colbert | 2 | man -old1900 -modern era5 living tv funny st.latenight comedian glasses us ~darkhair
Trevor Noah | 1 | man -old1900 modern era5 ~st.fam2015 living darkhair tv funny st.latenight comedian africa us
Bob Barker | 3 | man -old1900 -modern era4 st.fam60 st.fam80 ~darkhair tv st.gameshow ~nature ~catch aged us
Alex Trebek | 3 | man -old1900 -modern era4 darkhair tv st.gameshow ~clever ~beard canada us
Steve Harvey | 3 | man -old1900 -modern era4 living -darkhair tv funny st.gameshow ~st.daytalk comedian bald beard us st.daytalk
Ryan Seacrest | 2 | man -old1900 ~modern ~era5 living tv st.gameshow us darkhair
Dr. Phil | 1 | man -old1900 -modern ~era4 living -darkhair tv st.daytalk ~health bald beard us
Judge Judy | 2 | woman -old1900 -modern era4 ?living ~darkhair tv ~crime ~catch ~aged us
@ person one -old1000 -nature ~liked 
Simon Cowell | 4 | man -old1900 -modern ~era4 ~era5 living tv st.judge ~business ~music uk darkhair ~st.producer ~us
@ person one -old1000 -nature ~liked host
Mr. Rogers / Fred Rogers | 4 | man -old1900 -modern era4 st.fam80 darkhair tv st.kidstv st.puppet ~sings ~plays kids ~school us liked ~st.piano
Steve Irwin / the Crocodile Hunter | 4 | man -old1900 -modern era4 -darkhair tv nature catch aus blond liked
David Attenborough | 3 | man -old1900 -modern era4 ~st.fam60 st.fam80 ?living ~darkhair tv nature ~science ~writer st.sir aged uk
Bill Nye / the Science Guy | 3 | man -old1900 -modern era4 living darkhair tv st.kidstv science ~scientist ~school us ~clever
Ms. Rachel | 3 | woman -old1900 modern era5 st.fam2015 living darkhair ~tv st.online st.kidstv sings kids school ~pink us ~host ~hat
John Madden | 2 | man -old1900 -modern era4 st.fam80 darkhair ~tv st.coach st.nfl game us ~host -st.nfl ~st.nfl sport ~athlete
Tyra Banks | 2 | woman -old1900 ~modern era4 living darkhair tv st.model st.daytalk st.reality ~catch us -st.reality ~st.reality
Heidi Klum | 3 | woman -old1900 ~modern era4 living -darkhair tv st.model st.judge halloween ~catch de us blond ~costume
@ person one -old1000 -nature ~liked st.chef host
Julia Child | 3 | woman -old1900 -modern era4 st.fam80 tv ~fr ~writer ~st.tall us liked ~darkhair
Gordon Ramsay | 4 | man -old1900 -modern ~era4 living -darkhair tv st.reality st.judge ~catch uk blond ~us
Jamie Oliver | 2 | man -old1900 ~modern ~era4 ~era5 living darkhair tv ~writer uk
Martha Stewart | 3 | woman -old1900 -modern era4 ?living -darkhair tv business ~writer us blond ~st.daytalk
Guy Fieri | 3 | man -old1900 -modern era5 living -darkhair tv catch ~glasses beard us blond
Anthony Bourdain | 1 | man -old1900 -modern ~era4 ~era5 darkhair tv writer ~explorer us
@ person one -old1000 -nature ~liked st.magician
David Copperfield | 2 | man -old1900 -modern era4 st.fam80 living ~tv ~host tv us darkhair
David Blaine | 3 | man -old1900 ~modern ~era4 living st.stunt tv us darkhair
@ person one -old1000 -nature ~liked 
Evel Knievel | 2 | man -old1900 -modern era4 st.fam80 darkhair st.stunt hat costume white us
@ person one -old1000 -nature ~liked dances
Misty Copeland | 2 | woman -old1900 modern era5 living ~music st.ballet us darkhair
JoJo Siwa | 3 | woman -old1900 modern era5 ~st.fam2015 living -darkhair tv sings st.reality st.online ~st.kidstv ~kids hat colorful us blond -st.online ~st.online
Charli D'Amelio | 2 | woman -old1900 modern era5 st.fam2015 living ~tv ~music st.online ~st.reality us darkhair
@ person one -old1000 -nature ~liked fashion
Giorgio Armani | 2 | man -old1900 -modern era4 st.fam80 ~darkhair st.designer business ~aged it
Karl Lagerfeld | 2 | man -old1900 -modern era4 ~darkhair st.designer glasses ~aged de fr
Ralph Lauren | 2 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.designer business ~aged us
Vera Wang | 2 | woman -old1900 -modern era4 ?living st.designer ~party us darkhair
Anna Wintour | 2 | woman -old1900 -modern era4 ?living ~darkhair ~writer glasses uk us -uk ~uk
Naomi Campbell | 2 | woman -old1900 -modern era4 living st.model uk darkhair
Kate Moss | 2 | woman -old1900 ~modern era4 living -darkhair st.model uk blond
Gisele Bündchen | 2 | woman -old1900 modern ~era4 ~era5 living ~darkhair st.model latin ~blond
Kim Kardashian | 5 | woman -old1900 modern era5 living tv st.reality business ~st.online us darkhair ~st.designer ~actor
Kylie Jenner | 2 | woman -old1900 modern era5 living tv st.reality business ~st.online us darkhair st.childstar ~st.model
Paris Hilton | 3 | woman -old1900 modern era5 living -darkhair tv st.reality ~business ~sings ~st.mdj catch ~pink us blond ~st.model
@ person one -old1000 -nature ~liked st.online
MrBeast | 5 | man -old1900 modern era5 st.fam2015 living darkhair st.stagename ~money business ~beard us
PewDiePie | 2 | man -old1900 modern era5 living ~darkhair st.gamer st.stagename ~beard nordic ~blond
Ninja | 1 | man -old1900 modern era5 st.fam2015 living darkhair st.gamer st.stagename st.onename ~hat us colorful game
Logan Paul | 2 | man -old1900 modern era5 living -darkhair ~tv ~war strong st.wrestling ~st.boxing ~business us blond
Jake Paul | 2 | man -old1900 modern era5 living ~darkhair ~war strong st.boxing st.disneych ~actor us ~blond ~st.sitcom
IShowSpeed | 1 | man -old1900 modern era5 st.fam2015 living darkhair st.gamer st.stagename st.onename us ~st.soccer ~funny ~sings
@ person one -old1000 -nature ~liked st.basketball
Michael Jordan / MJ | 5 | man -old1900 -modern era4 living -darkhair st.bulls st.olygold ~business ~actor bald ~st.tall us liked business ~film
LeBron James / King James | 5 | man -old1900 modern era5 living ~darkhair st.lakers st.olygold ~actor beard ~bald ~st.tall us
Kobe Bryant | 5 | man -old1900 ~modern era4 ~darkhair st.lakers st.olygold st.oscar ~bald us
Shaquille O'Neal / Shaq | 4 | man -old1900 ~modern era4 living -darkhair ~tv st.lakers st.olygold ~actor ~st.mrap ~host ~st.onename ~funny bald st.tall us ~strong
Magic Johnson | 3 | man -old1900 -modern era4 ~st.fam80 living ~darkhair st.lakers st.olygold business ~st.stagename ~bald us
Kareem Abdul-Jabbar | 2 | man -old1900 -modern era4 st.fam80 ?living ~darkhair st.lakers ~actor ~writer ~glasses ~bald st.tall us -glasses glasses
Larry Bird | 2 | man -old1900 -modern era4 ~st.fam80 living -darkhair st.olygold ~st.coach ~beard us blond
Stephen Curry | 4 | man -old1900 modern era5 living darkhair st.olygold ~beard us -st.tall
Kevin Durant | 2 | man -old1900 modern era5 living darkhair st.olygold ~beard st.tall us ~business ~st.online
Dennis Rodman | 2 | man -old1900 -modern era4 living darkhair st.bulls ~st.wrestling colorful ~costume us
Yao Ming | 2 | man -old1900 modern ~era5 living darkhair st.tall china ~us
Caitlin Clark | 3 | woman -old1900 modern era5 st.fam2015 living ~darkhair us ~blond
@ person one -old1000 -nature ~liked st.nfl
Tom Brady | 5 | man -old1900 ~modern ~era4 ~era5 living darkhair ~tv ~hat st.qb ~host us ~business
Peyton Manning | 3 | man -old1900 ~modern ~era4 living ~darkhair ~tv ~hat st.qb ~host us ~bald ~st.snl ~funny
Patrick Mahomes | 4 | man -old1900 modern era5 st.fam2015 living darkhair ~hat st.qb us
Joe Montana | 2 | man -old1900 -modern era4 ~st.fam80 ?living ~darkhair ~hat st.qb us ~aged
Travis Kelce | 2 | man -old1900 modern era5 living darkhair ~tv ~hat ~host beard us
Deion Sanders / Prime Time | 2 | man -old1900 -modern era4 living darkhair st.baseball st.coach ~hat ~glasses ~beard ~st.stagename us
@ person one -old1000 -nature ~liked st.baseball
Babe Ruth | 4 | man old1900 era3 -modern era4 st.fam60 st.fam80 hat st.yankees us darkhair st.homerun
Jackie Robinson | 3 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair hat us st.dodgers
Mickey Mantle | 1 | man -old1900 -modern era4 st.fam60 st.fam80 -darkhair hat st.yankees us blond
Hank Aaron | 2 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair hat us st.homerun
Derek Jeter | 3 | man -old1900 ~modern era4 living darkhair hat st.yankees us
Shohei Ohtani | 4 | man -old1900 modern era5 living hat japan darkhair st.dodgers ~us
Aaron Judge | 2 | man -old1900 modern era5 ~st.fam2015 living darkhair hat st.yankees ~st.tall ~beard us ~st.homerun
@ person one -old1000 -nature ~liked st.hockey
Wayne Gretzky / the Great One | 4 | man -old1900 -modern era4 ~st.fam80 living ~darkhair ~hat canada ~blond ~st.coach ~us
Sidney Crosby | 2 | man -old1900 modern era5 living darkhair ~hat st.olygold canada ~us
@ person one -old1000 -nature ~liked st.soccer
Pelé | 5 | man -old1900 -modern era4 ~st.fam60 st.fam80 darkhair st.worldcup st.onename ~st.stagename latin liked
Diego Maradona | 4 | man -old1900 -modern era4 st.worldcup st.barca latin darkhair
Lionel Messi | 5 | man -old1900 modern era5 living st.worldcup st.barca st.olygold beard latin ~us darkhair liked
Cristiano Ronaldo / CR7 | 5 | man -old1900 modern era5 living st.realmadrid st.manutd catch ~business ~st.online es darkhair
Neymar | 3 | man -old1900 modern era5 living darkhair st.barca st.olygold st.onename latin
Kylian Mbappé | 3 | man -old1900 modern era5 st.fam2015 living darkhair st.worldcup st.realmadrid fr
David Beckham | 4 | man -old1900 ~modern era4 living ~darkhair st.manutd st.realmadrid st.sir ~business ~st.model ~fashion ~beard uk ~blond ~us
Zinedine Zidane / Zizou | 2 | man -old1900 ~modern era4 living -darkhair st.worldcup st.realmadrid st.coach bald fr
Ronaldo Nazário / Ronaldo / R9 | 2 | man -old1900 ~modern era4 living ~darkhair st.worldcup st.realmadrid st.barca st.onename ~bald latin
Ronaldinho | 2 | man -old1900 modern ~era4 ~era5 living st.worldcup st.barca st.onename latin darkhair
Erling Haaland | 2 | man -old1900 modern era5 st.fam2015 living -darkhair ~st.tall nordic blond
Mohamed Salah / Mo Salah | 2 | man -old1900 modern era5 st.fam2015 living beard egypt darkhair
Mia Hamm | 2 | woman -old1900 ~modern era4 living darkhair st.worldcup st.olygold us
Megan Rapinoe | 2 | woman -old1900 modern era5 living st.worldcup st.olygold ~colorful us ~blond blond -darkhair
@ person one -old1000 -nature ~liked st.tennis
Serena Williams | 5 | woman -old1900 modern ~era4 ~era5 living darkhair st.olygold ~business ~fashion us ~strong -st.tall
Venus Williams | 2 | woman -old1900 modern ~era4 living darkhair st.olygold us st.tall
Roger Federer | 4 | man -old1900 modern ~era4 ~era5 living darkhair st.olygold de liked
Rafael Nadal / Rafa | 3 | man -old1900 modern era5 living st.olygold ~hat es darkhair
Novak Djokovic | 3 | man -old1900 modern era5 living st.olygold russia darkhair
Billie Jean King | 2 | woman -old1900 -modern era4 st.fam80 ?living ~darkhair glasses us
Andre Agassi | 2 | man -old1900 -modern era4 living ~darkhair st.olygold ~bald us
Coco Gauff | 2 | woman -old1900 modern era5 st.fam2015 living darkhair ~st.childstar us
Carlos Alcaraz | 2 | man -old1900 modern era5 st.fam2015 living es darkhair
@ person one -old1000 -nature ~liked st.golf
Tiger Woods | 5 | man -old1900 ~modern era4 living ~darkhair hat ~red ~bald us ~st.childstar
Jack Nicklaus / the Golden Bear | 2 | man -old1900 -modern era4 st.fam80 ?living ~darkhair ~aged us ~blond
@ person one -old1000 -nature ~liked st.boxing
Muhammad Ali / the Greatest | 5 | man -old1900 -modern era4 ~st.fam60 st.fam80 ~war strong st.olygold catch ~st.stagename fast us darkhair liked
Mike Tyson / Iron Mike | 4 | man -old1900 -modern era4 living ~darkhair ~war strong ~actor ~bald us ~game ~st.voice ~film ~funny
George Foreman | 2 | man -old1900 -modern era4 st.fam80 -darkhair ~war strong st.olygold business ~kitchen bald us
Floyd Mayweather | 2 | man -old1900 ~modern era4 living ~darkhair ~war strong ~money ~bald us
Manny Pacquiao | 2 | man -old1900 ~modern era4 living darkhair ~war strong st.politics ~sings asia
@ person one -old1000 -nature ~liked st.wrestling
Hulk Hogan | 4 | man -old1900 -modern era4 -darkhair ~tv ~tv ~war strong ~actor st.reality catch st.stagename ~hat beard ~bald us blond -st.reality ~st.reality
Dwayne Johnson / Dwayne The Rock Johnson | 5 | man -old1900 ~modern era4 living -darkhair ~tv ~war strong actor st.action st.fastf st.voice disney catch st.stagename bald us
John Cena | 4 | man -old1900 ~modern ~era5 living ~darkhair ~tv ~war strong actor ~st.action st.fastf catch us ~bald
Stone Cold Steve Austin | 1 | man -old1900 -modern era4 living -darkhair ~tv ~war strong catch st.stagename bald beard us
The Undertaker | 1 | man -old1900 -modern era4 living ~tv ~war strong st.stagename hat ~costume ~halloween ~scary us darkhair
Andre the Giant | 2 | man -old1900 -modern era4 st.fam80 darkhair ~tv ~war strong actor st.tall ~giant st.stagename fr ~us
@ person one -old1000 -nature ~liked athlete
Ronda Rousey | 1 | woman -old1900 modern era5 living -darkhair ~tv st.wrestling ~st.martial ~war strong ~st.fastf ~actor us blond
@ person one -old1000 -nature ~liked st.track
Usain Bolt / Lightning Bolt | 5 | man -old1900 modern era5 living darkhair fast st.olygold ~st.tall ~catch latin
Jesse Owens | 3 | man -old1900 -modern era4 st.fam60 st.fam80 darkhair fast st.olygold us
Carl Lewis | 2 | man -old1900 -modern era4 living darkhair fast st.olygold us
Florence Griffith Joyner / Flo-Jo | 1 | woman -old1900 -modern era4 darkhair fast st.olygold ~fashion us
@ person one -old1000 -nature ~liked st.swimming
Michael Phelps | 5 | man -old1900 modern era5 living darkhair st.olygold ~st.tall us fast
Katie Ledecky | 2 | woman -old1900 modern era5 living st.olygold us ~fast ~darkhair
@ person one -old1000 -nature ~liked st.gymnast
Simone Biles | 5 | woman -old1900 modern era5 living st.olygold us darkhair liked
Nadia Comăneci | 2 | woman -old1900 -modern era4 st.fam80 living darkhair st.olygold st.childstar russia ~us
@ person one -old1000 -nature ~liked athlete
Michelle Kwan | 1 | woman -old1900 modern era4 living snow winter ~dances us darkhair
@ person one -old1000 -nature ~liked st.skisnow
Shaun White / the Flying Tomato | 2 | man -old1900 modern ~era5 living -darkhair ~hat st.olygold ~game us redhair
Lindsey Vonn | 2 | woman -old1900 modern era5 living -darkhair ~hat st.olygold us blond ~fast
@ person one -old1000 -nature ~liked st.racing
Lewis Hamilton | 3 | man -old1900 modern era5 living darkhair ~hat st.sir ~fashion ~beard uk
Michael Schumacher | 2 | man -old1900 -modern era4 ?living darkhair ~hat de
Ayrton Senna | 1 | man -old1900 -modern era4 darkhair ~hat latin
Max Verstappen | 2 | man -old1900 modern era5 ~st.fam2015 living darkhair ~hat nl
@ person one -old1000 -nature ~liked st.chessp
Magnus Carlsen | 2 | man -old1900 modern era5 living darkhair nordic
Garry Kasparov | 2 | man -old1900 -modern era4 living ~st.politics russia darkhair
Bobby Fischer | 1 | man -old1900 -modern era4 ~st.fam60 st.fam80 darkhair us
@ person one -old1000 -nature ~liked st.cricket
Sachin Tendulkar | 2 | man -old1900 ~modern era4 living darkhair india
Virat Kohli | 1 | man -old1900 modern era5 living darkhair beard india
@ person one -old1000 -nature ~liked athlete
Tony Hawk / the Birdman | 4 | man -old1900 -modern era4 living game ~hat us ~st.stunt ~darkhair
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
