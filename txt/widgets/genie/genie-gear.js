/* What the genie knows about gear: tools, machines, electronics, vehicles, instruments, sports gear, weapons, medical and scientific things, famous objects */
(function () {
  const P = { id: 'gear', qs: `
= Kinds of gear
instrum | {Is} a musical instrument? | music play band orchestra
gadget | {Is} an electronic gadget, like a phone or a computer? | device electronics tech
outofuse | {Is} mostly out of use today? | old obsolete history antique museum
scifi | {Is} from a famous science-fiction story? | star wars trek future time travel
= Getting around
onroad | {Does} drive on roads? | car street highway
onrails | {Does} run on rails or a track? | train railway tracks
floats | {Does} float on water? | boat ship raft
dives | {Can} go under water? | submarine dive underwater
wheel2 | {Does} have exactly two wheels? | bike motorcycle
wheel4 | {Does} have exactly four wheels? | car
wheelmany | {Does} have more than four wheels? | truck train
muscle | {Is} moved only by people's own strength? | push pull pedal row human power
pedals | {Do} you pedal {it} to make {it} go? | bike bicycle feet
riders | {Does} carry lots of passengers? | bus crowd people
fare | Can you ride {it} by buying a ticket? | public transport fare ticket
cargo | {Does} carry goods or heavy loads? | freight truck haul
sail | {Does} have a sail? | sailing
propel | {Does} have a propeller or spinning rotor blades? | rotor fan blades
rowed | {Do} you row {it} or move {it} with a paddle? | oar paddle row
standon | Do you stand on {it} to ride {it}? | board balance
license | Do you need a license to drive or use {it}? | permit law driver
pulled | {Is} pulled by animals, like horses or dogs? | horse carriage
emerg | {Is} used by firefighters, police or ambulance crews? | emergency rescue siren
racing | {Is} used for racing? | race speed competition
gasol | {Does} burn gasoline, diesel or another fuel? | gas fuel petrol oil
steam | {Does} run on steam? | steam engine coal
wind | {Is} driven by the wind? | breeze
crewed | {Has} carried people into space? | astronaut manned
orbit | {Does} circle around the Earth? | orbit
disaster | {Is} famous for a terrible accident? | sank crash fire wreck
= Music
blown | {Do} you blow into {it}? | wind instrument breath
brass | {Is} a brass instrument, like a trumpet? | horn
strings | {Does} have strings? | string
bowed | {Is} played with a bow? | violin bow
plucked | {Do} you pluck or strum {its} strings? | guitar strum
struck | {Do} you hit or shake {it} to make a sound? | percussion drum beat
keyboard | {Does} have a keyboard, like a piano or a computer? | keys type
orchestra | {Is} played in an orchestra? | classical symphony
rockband | {Is} played in a rock band? | rock pop band
jazz | Do you link {it} with jazz? | jazz blues
marching | {Is} played in a marching band? | parade band
folk | Do you link {it} with country or folk music? | country folk bluegrass
chin | {Do} you hold {it} under your chin to play {it}? | violin
slide | {Does} have a slide you push in and out? | trombone
playsrec | {Does} play recorded music or sound? | stereo player audio record
speakinto | {Do} you speak or sing into {it}? | voice
medium | {Is} something you put into a player, like a tape or a disc? | disc tape storage data
= Electronics
phonecall | {Can} you make phone calls with {it}? | call telephone
online | {Does} connect to the internet? | internet wifi web
photos | {Does} take photos or videos? | picture camera film
lens | {Does} have a lens? | glass optics
showpics | {Does} show pictures or films? | movies video watch
touchscr | {Does} have a touch screen? | touch tap swipe
battery | {Does} run on batteries, or {is} charged up? | charge rechargeable cordless
plugs | {Is} usually plugged into the wall? | plug socket outlet cord
videogame | {Is} used to play video games? | console gaming
compute | {Does} do calculations or run programs? | computer calculate program
pcpart | {Is} part of a computer, or plugged into one? | accessory peripheral
buttons | {Does} have buttons you press? | button press
= Tools and work
blade | {Does} have a blade? | knife cut sharp
trigger | {Does} have a trigger? | gun pull
pound | {Is} used to hit or pound things? | hammer bang
turnscrew | {Is} used to turn screws, nuts or bolts? | screw bolt fix
digs | {Is} used for digging or moving earth? | dig soil dirt ground
hoist | {Does} lift heavy loads or people up? | lift raise up
builder | {Is} used on a building site? | construction build worker
crops | {Is} used to plant or harvest crops? | harvest field grain farmer
rope | {Does} have a rope, a chain or a cable? | cord line
needle | {Does} have a needle? | pin
sprays | {Does} spray water or something else? | spray squirt hose
alarm | {Does} warn people with a loud sound? | siren warning loud alert
findway | {Does} help you find your way? | navigation direction north
weather | {Does} have to do with the weather? | rain wind forecast
= Sports gear
isball | {Is} a ball? | round play
hitball | {Do} you hit a ball or a puck with {it}? | bat racket club stick
kicked | {Is} kicked? | foot kick
throwit | Do you throw {it}? | throw toss
teamsp | {Is} used in a team sport? | team players
gym | Would you find {it} in a gym? | fitness exercise workout
wornfeet | Do you wear {it} on your feet? | shoes boots skates
onhead | Do you wear {it} on your head or face? | helmet head mask
protect | {Is} made to protect people from getting hurt? | safety guard armor
aims | Do you aim {it} at a target? | target aim shoot
golfg | {Is} used in golf? | golf
baseballg | {Is} used in baseball? | baseball
basketg | {Is} used in basketball? | basketball
soccerg | {Is} used in soccer? | soccer football
footballg | {Is} used in American football? | football NFL
tennisg | {Is} used in tennis? | tennis
hockeyg | {Is} used in hockey? | hockey ice
boxingg | {Is} used in boxing? | boxing fight
fishingg | {Is} used for fishing? | fish fishing angler
campg | {Is} used for camping or hiking? | camp hike outdoors
= Weapons and war
shoots | {Does} shoot or launch something? | fire projectile launch
explodes | {Can} explode, or {does} use gunpowder? | bomb blast boom
knights | {Does} have to do with knights and castles? | medieval castle armor
= Doctors and science
doctoruse | {Is} used by doctors, nurses or dentists? | hospital clinic
patient | {Is} used by people who are sick or hurt? | patient injury
teeth | {Does} have to do with teeth? | dentist mouth
inbody | {Does} go inside the body? | inside skin
breathe | {Does} help you breathe? | air oxygen
lab | Would you find {it} in a laboratory? | lab experiment chemistry
magnify | {Does} make things look bigger or nearer? | zoom magnify
> bowed : strings instrum
> plucked : strings instrum
> brass : blown instrum metal
> chin : bowed
> instrum : music
> crewed : space
> orbit : space
> pedals : muscle
> rowed : muscle water
> golfg : sport
> baseballg : sport
> basketg : sport
> soccerg : sport
> footballg : sport
> tennisg : sport
> hockeyg : sport
> boxingg : sport
> teamsp : sport
= Where and by whom
outdoors | {Is} mostly used outdoors? | outside open air
atwork | {Is} mostly used by people at work, for their job? | job worker professional
`, ents: `
// hand tools and the workshop
@ thing tool held
a hammer / claw hammer | 5 | s2-3 metal ~wood pound builder home ~garden ~farm noise old1000 ~weapon ~danger ~point ~gray ~black ~brown ~red ~cheap ~shop ~outdoors ~atwork tiny
a screwdriver | 5 | s2 metal plastic turnscrew home long ~point builder ~cheap old1900 ~red ~yellow ~black ~gold ~atwork tiny
a saw / handsaw | 5 | s2-3 metal ~wood blade point ~teeth builder ~forest old1000 ~danger ~noise ~flat ~gold ~flat ~home ~outdoors ~atwork tiny
a wrench / spanner | 4 | s2 metal turnscrew builder ~gold ~gray ~shiny old1900 ~long ~home ~atwork tiny
a pair of pliers | 3 | s2 metal opens home builder ~red ~gold ~gray old1900 ~point ~turnscrew ~atwork ~blade tiny
a power drill / electric drill | 4 | s2-3 metal plastic electric battery ~plugs engine trigger ~turnscrew noise builder ~yellow ~black ~danger buttons ~point ~robot ~home ~atwork tiny
an axe / hatchet | 4 | s2-3 metal wood blade point forest ~farm ~campg ~weapon ~war danger old1000 ~long ~red ~brown ~gold ~emerg outdoors ~atwork tiny
a chisel | 2 | s2 metal ~wood point blade long builder old1000 ~gold atwork tiny
a spirit level / level | 2 | s2-3 metal ~plastic long builder measure ~yellow ~green ~home old1900 atwork tiny
a tape measure / measuring tape | 3 | s1-2 metal plastic measure builder home yellow ~black ~round ~cheap old1900 ~atwork tiny
a crowbar | 2 | s3 metal long ~point builder ~crime ~weapon ~red ~black ~gold old1900 ~strong ~atwork tiny
a sledgehammer | 2 | s3 metal ~wood pound builder ~long ~strong noise old1900 ~danger ~gray atwork tiny
a mallet | 2 | s2-3 wood ~plastic pound builder old1000 noise ~brown ~atwork tiny
a shovel / spade | 4 | s3 metal ~wood ~plastic digs garden farm builder long ~point ~snow ~winter old1000 ~red ~brown ~gold ~home ~sea ~crops outdoors ~atwork tiny
a pickaxe | 3 | s3 metal wood digs point ~mountain ~builder old1000 ~game ~weapon ~gray ~brown ~pound outdoors atwork tiny
a rake | 3 | s3 ~metal ~plastic garden farm long old1000 ~home ~green ~brown ~digs ~crops ~wood outdoors ~atwork point ~clean tiny
a hoe | 2 | s3 metal wood garden farm long digs crops old1000 ~brown outdoors ~atwork ~blade -point tiny
a pitchfork | 3 | s3 metal wood farm long point ~crops old1000 ~weapon ~garden ~brown outdoors atwork ~halloween ~scary tiny
a scythe | 2 | s3-4 metal wood blade point long farm crops old1000 danger ~outofuse ~scary ~halloween ~myth ~gold ~brown outdoors atwork ~tiny
a sickle | 2 | s2-3 metal ~wood blade point farm crops old1000 ~outofuse ~round ~russia ~gold outdoors atwork tiny
a trowel | 2 | s2 metal ~wood garden builder digs ~point ~flat old1900 ~gold ~crops outdoors ~atwork tiny
a wheelbarrow | 4 | s4 metal ~plastic ~wood wheels holds garden farm builder muscle cargo ~green ~red ~old1000 old1900 ~digs ~held outdoors ~atwork
a ladder / stepladder | 4 | s4-5 metal ~wood long builder home ~legs ~garden ~farm old1000 ~danger ~emerg -held ~gray ~brown ~outdoors ~atwork
an anvil | 2 | s3-4 metal old1000 ~outofuse ~noise ~pound -held black gray ~comic ~strong atwork ~tiny
a vise / vice | 1 | s2-3 metal opens gray -held old1900 ~blue ~builder atwork tiny
a toolbox | 3 | s3 metal ~plastic holds opens home red ~gray ~black ~tool ~held ~builder old1900 ~atwork tiny
a Swiss Army knife / pocketknife | 4 | s1 metal ~plastic blade point red de campg campg opens ~danger ~weapon ~cheap old1900 ~shiny ~gold tiny
a chainsaw | 4 | s3 metal plastic blade point ~teeth engine gasol ~electric noise danger forest ~trigger ~rope ~scary ~film ~orange ~red ~yellow ~robot ~garden ~farm ~smell ~weapon ~halloween outdoors atwork tiny
a nail gun | 1 | s2-3 metal plastic trigger shoots builder electric ~battery ~plugs noise danger ~engine ~aims atwork tiny
a hot glue gun / glue gun | 2 | s2 plastic trigger electric plugs hot ~kids ~school ~office ~colorful tiny
a soldering iron | 1 | s2 metal plastic electric plugs hot point long ~science atwork tiny
a blowtorch | 2 | s2-3 metal hot light ~danger gasol ~builder ~noise ~cook atwork ~kitchen tiny
a welding torch / welder | 2 | s3 metal electric ~gasol hot light danger builder ~noise ~plugs atwork tiny
a car jack / jack | 2 | s2-3 metal hoist ~red ~black ~held ~atwork ~tool ~emerg ~onroad ~builder old1900 gray tiny
a pulley | 2 | s1-3 metal ~wood rope round hoist old1000 science ~school -held ~tool ~atwork tiny
a magnet | 5 | s1-2 metal red gray ~round science ~cheap ~home ~kitchen ~old1000 ~held ~tool old1900 ~school tiny
a battery | 5 | s1 metal ~electric ~battery home shop cheap ~daily ~black ~gold ~orange ~long ~round science old1900 -tool -held tiny
a nail | 3 | s1 metal point long builder home cheap gray ~shiny old1000 ~held ~tool ~atwork pound tiny
a screw | 3 | s1 metal point builder home cheap gray ~shiny old1900 -held ~tool ~atwork turnscrew ~long tiny
a bolt / nut and bolt | 2 | s1 metal builder ~turnscrew home cheap gray ~round old1900 -held ~tool ~atwork -point ~long tiny
a gear / cogwheel | 2 | s1-4 metal round ~wheels gray ~gold ~robot ~teeth ~science old1900 -held -tool ~atwork ~shiny ~tiny
a flashlight / torch | 5 | s2 metal ~plastic electric battery light night campg campg home buttons ~black ~yellow ~gold ~long ~old1900 ~emerg ~shop ~cheap ~tool ~outdoors tiny
a lantern | 3 | s2-3 metal glass light ~hot night campg campg old1000 ~outofuse ~electric ~battery ~gasol ~gold ~black ~tool ~outdoors tiny
a sewing machine | 3 | s3-4 metal plastic electric plugs needle noise engine robot ~home old1900 fashion ~white ~black ~pedals -held ~tool ~buttons ~atwork ~tiny
a spinning wheel | 2 | s3-4 wood ~wheels ~round outofuse ~old1000 old1900 tale ~disney brown ~pedals ~muscle ~fashion -held -tool ~point ~atwork ~tiny
a loom | 1 | s4-5 wood old1000 ~outofuse brown ~robot ~cloth ~fashion -held ~tool atwork
// on the farm and on the building site
@ thing
a printing press | 2 | s5 metal wood ~outofuse old1900 ~paper ~write ~read de ~robot ~book ~school ~black atwork ~giant
a windmill | 4 | s7 wood ~stone ~metal wind farm nl ~old1000 old1900 ~outofuse ~sail ~propel ~crops ~moves ~robot ~white ~brown ~red ~book ~es outdoors ~atwork giant
a water wheel / waterwheel | 1 | s6 wood ~metal round ~wheels water old1000 old1900 outofuse ~farm ~moves ~robot brown ~nature outdoors ~atwork giant
a wind turbine / windmill for power | 3 | s8 metal ~plastic white wind propel ~electric ~modern ~farm ~sea ~moves ~robot ~long ~science ~nature ~blade outdoors ~atwork giant
a solar panel | 3 | s3-5 glass ~metal flat black blue ~electric ~modern ~home ~space ~shiny ~science ~summer outdoors ~tiny
a generator | 1 | s3-4 metal engine gasol ~electric noise ~emerg ~smell ~robot ~red ~yellow ~builder ~campg ~hot ~outdoors ~atwork ~pricey ~gadget old1900 ~tiny
a scarecrow | 3 | s4 cloth ~wood ~paper farm garden face ~legs ~scary ~halloween ~book ~film hat ~funny brown ~yellow ~old1000 old1900 ~deco ~crops outdoors ~atwork
a tractor | 5 | s5 metal engine gasol wheels wheel4 farm crops ~yellow noise ~moves robot sit ~street ~cargo pricey ~strong ~license ~us ~old1900 ~digs ~red ~green glass outdoors atwork ~giant
a combine harvester / combine | 3 | s6 metal engine gasol wheels wheel4 farm crops green ~red ~yellow noise robot pricey ~blade ~point ~food sit ~moves ~glass outdoors atwork giant
a plow / plough | 3 | s4 metal ~wood farm crops digs ~point ~pulled old1000 ~held ~brown ~gray ~tool outdoors atwork
a bulldozer | 4 | s6 metal engine gasol ~wheels builder digs yellow noise robot strong pricey sit ~moves ~danger ~license ~glass blade outdoors atwork -long giant
an excavator / digger | 4 | s6 metal engine gasol ~wheels yellow ~orange builder digs robot noise strong pricey sit ~moves ~danger ~license ~glass ~long ~point outdoors atwork hoist giant
a crane / construction crane | 4 | s7-8 metal engine ~gasol ~electric builder hoist rope cargo yellow ~red ~long robot ~noise pricey strong ~street ~sea ~moves ~wheels ~danger ~glass ~sit old1900 ~old1000 outdoors atwork giant
a cement mixer / concrete mixer | 3 | s6 metal engine gasol wheels wheelmany onroad builder cargo holds robot noise ~round ~white ~orange ~gray ~stone street license ~moves pricey glass outdoors atwork giant
a dump truck | 4 | s6 metal engine gasol wheels wheelmany onroad builder cargo holds yellow ~orange robot noise license pricey ~kids street ~moves ~strong ~digs glass outdoors atwork giant
a steamroller / road roller | 2 | s5-6 metal engine gasol wheels ~onroad builder yellow ~steam robot noise strong ~comic ~funny ~moves ~outofuse sit old1900 outdoors atwork ~giant
a jackhammer | 3 | s3-4 metal ~engine ~electric builder pound noise ~street ~point ~danger ~robot strong held tool ~digs outdoors atwork ~tiny
a forklift | 3 | s5 metal engine ~electric ~gasol wheels wheel4 hoist cargo yellow ~orange robot sit ~license noise ~moves ~builder ~glass ~outdoors atwork ~giant
a snowplow | 2 | s6 metal engine gasol wheels onroad snow winter ~orange ~yellow robot noise street license ~digs ~moves ~clean ~blade glass outdoors atwork giant
a garbage truck | 4 | s6 metal engine gasol wheels wheelmany onroad street cargo holds smell noise robot license ~green ~white ~orange ~daily ~clean ~moves ~kids glass outdoors atwork giant
a wrecking ball | 2 | s5 metal round black gray rope builder strong ~danger noise ~film ~isball outdoors atwork ~giant
scaffolding | 2 | s7 metal ~wood builder ~long ~street gray ~danger outdoors atwork giant
a tow truck | 3 | s6 metal engine gasol wheels onroad ~wheelmany rope hoist cargo street license robot noise ~emerg ~yellow ~red ~light ~moves glass outdoors atwork giant
a fire hydrant | 3 | s3-4 metal red ~yellow street emerg ~sprays ~water ~wet old1900 daily ~us outdoors atwork ~tiny
a traffic light / stoplight | 4 | s4-5 metal glass ~plastic red yellow green light electric street daily ~onroad ~measure ~long outdoors
a parking meter | 2 | s4 metal street money ~electric ~battery ~screen measure gray ~outofuse ~buttons outdoors
@ thing tool
a lawn mower / lawnmower | 4 | s4 metal ~plastic wheels wheel4 engine gasol ~electric blade point garden noise ~green ~red ~home ~summer ~held ~robot ~danger ~smell ~pricey old1900 ~hot ~sit outdoors ~atwork
a leaf blower | 2 | s3 plastic engine gasol ~electric ~battery noise garden ~robot ~trigger ~worn ~modern ~orange ~red held ~clean outdoors ~atwork tiny
// computers, phones and other electronics
@ thing gadget electric
a computer / desktop computer / PC | 5 | s3-4 plastic plugs screen keyboard compute online office home ~daily ~pricey buttons ~gray ~black ~white robot ~clever ~school ~write ~read ~talk ~light ~videogame ~noise ~modern showpics ~science ~phonecall ~playsrec ~glass ~metal ~atwork ~tiny
a laptop / notebook computer | 5 | s2-3 plastic battery ~plugs screen keyboard compute online opens office home ~daily ~pricey buttons ~touchscr ~gray ~black ~gold robot ~clever school ~write ~read ~talk ~light showpics ~videogame modern ~photos ~lens ~phonecall ~flat ~held ~playsrec ~glass ~hot ~bedroom ~metal ~atwork tiny
a tablet / iPad | 4 | s2 glass battery screen touchscr compute online ~daily ~pricey flat black ~gray ~gold showpics photos lens ~phonecall ~videogame ~read ~kids modern held ~buttons ~light ~talk ~school ~robot ~write ~playsrec ~us ~keyboard ~metal home ~office tiny
a smartphone / cell phone / mobile phone / iPhone | 5 | s1-2 glass battery screen touchscr compute online phonecall talk speakinto photos lens showpics playsrec ~videogame home daily held ~pricey ~black ~colorful ~buttons ~light noise modern ~liked ~clever ~robot ~alarm ~findway ~measure flat ~music ~read ~write ~keyboard ~metal ~shiny ~us tiny
a telephone / landline / home phone | 4 | s2-3 plastic plugs phonecall talk speakinto noise old1900 ~outofuse buttons ~black ~white ~red ~held ~round ~rope ~home office ~atwork tiny
a payphone / pay phone / phone booth | 2 | s4-5 metal glass ~plastic phonecall talk speakinto street money buttons outofuse ~old1900 ~red ~uk ~comic ~film -gadget ~outdoors
a walkie-talkie / two-way radio | 3 | s2 plastic battery talk speakinto buttons noise held ~emerg ~war ~kids ~toy ~black ~yellow ~campg ~phonecall ~long ~outdoors ~atwork tiny
a pager / beeper | 1 | s1 plastic battery talk screen buttons noise outofuse ~doctoruse black ~modern atwork tiny
a fax machine | 1 | s3 plastic plugs talk ~paper office buttons noise outofuse ~phonecall ~write ~read gray white robot atwork tiny
a telegraph | 2 | s2-3 metal talk old1900 outofuse noise ~us ~war ~buttons ~held -gadget ~wood atwork tiny
a smartwatch / Apple Watch | 3 | s1 glass ~plastic battery screen touchscr compute online worn measure ~phonecall ~talk ~health ~sport modern ~pricey black ~colorful ~buttons ~fashion ~daily ~round ~us ~face ~metal tiny
a computer keyboard | 3 | s2-3 plastic ~battery ~plugs keyboard buttons pcpart office home ~daily write flat ~long black ~white ~atwork tiny
a computer mouse | 4 | s1 plastic ~battery pcpart buttons held office home ~daily ~light ~black ~white ~round ~modern ~atwork tiny
a computer monitor / monitor | 2 | s3 plastic glass plugs screen showpics pcpart office ~flat black ~light ~home ~atwork tiny
a printer | 3 | s3 plastic plugs ~paper pcpart office noise ~write buttons ~white ~black ~robot ~modern ~read ~home ~atwork tiny
a photocopier / copy machine | 2 | s4 plastic metal plugs office ~paper buttons ~screen noise ~light gray white robot atwork
a 3D printer | 2 | s3 plastic metal plugs modern science ~school ~robot ~pcpart ~screen ~hot ~noise ~atwork tiny
a USB stick / flash drive / thumb drive | 3 | s1 plastic metal pcpart medium modern ~cheap ~colorful ~black ~electric ~held ~home ~office tiny
a floppy disk | 3 | s1 plastic medium pcpart outofuse flat black ~blue ~colorful ~modern ~gadget -electric tiny
a microchip / computer chip | 2 | s0-1 ~plastic ~glass compute pcpart ~black ~green ~science ~modern ~flat ~robot ~metal tiny
a router / Wi-Fi router | 2 | s2-3 plastic plugs online home pcpart modern black ~white ~light ~office tiny
a webcam | 2 | s1 plastic photos lens pcpart online ~plugs modern office black ~round ~home tiny
a calculator | 4 | s2 plastic battery compute buttons screen ~measure school office home held black ~gray ~cheap ~modern ~clever ~robot ~keyboard ~tool ~atwork tiny
a PlayStation / game console / video game console | 4 | s2-3 plastic plugs videogame compute online toy ~kids ~game modern ~liked ~pricey black ~white ~buttons japan ~robot ~brand ~showpics ~playsrec ~holds ~home tiny
an Xbox | 3 | s2-3 plastic plugs videogame compute online toy ~kids ~game modern ~liked ~pricey black green ~white ~buttons us ~robot ~brand ~showpics ~playsrec ~holds ~home tiny
a Nintendo Switch | 3 | s2-3 plastic glass battery screen touchscr videogame compute online toy home ~game modern liked ~pricey held red blue black buttons japan ~robot ~brand showpics ~playsrec ~kids tiny
a Game Boy | 3 | s2 plastic battery screen videogame compute toy kids ~home ~game modern ~liked held gray buttons japan outofuse ~robot ~brand ~pocket ~noise ~showpics tiny
a video game controller / gamepad | 3 | s2 plastic battery ~plugs videogame buttons held toy ~pcpart ~kids black ~white ~game modern ~home tiny
a joystick | 2 | s2 plastic ~plugs videogame buttons held ~long ~pcpart ~outofuse ~black ~red ~fly ~modern ~toy tiny
an arcade machine / arcade game | 3 | s4-5 ~wood plastic glass plugs screen videogame buttons light noise money toy ~game ~outofuse colorful ~modern ~liked ~kids ~party ~compute ~showpics robot ~pricey ~metal
a VR headset / virtual reality headset | 2 | s2-3 plastic glass battery screen showpics videogame worn onhead lens compute modern black ~white ~pricey ~toy ~scifi ~online tiny
an e-reader / Kindle | 3 | s2 plastic glass battery screen touchscr read online ~compute modern flat black held ~book ~buttons us ~brand tiny
a GPS / sat nav | 2 | s2 plastic battery screen touchscr findway ~space ~online modern ~measure ~onroad black ~held ~noise ~compute ~outdoors ~atwork tiny
a smart speaker / Alexa | 3 | s2-3 plastic plugs online playsrec speakinto compute music noise modern ~light black ~gray ~round ~clever ~robot ~brand ~buttons ~talk ~us ~home ~kitchen tiny
a remote control / remote | 5 | s2 plastic battery buttons held home daily black ~long ~cheap tiny
a television / TV | 5 | s3-5 plastic glass plugs screen showpics playsrec ~online noise light home daily liked ~flat black ~pricey ~tv ~bedroom ~kids ~film ~buttons ~tiny
a radio | 5 | s2-3 plastic ~metal ~wood ~battery ~plugs playsrec music noise ~daily ~outofuse ~talk ~old1900 ~buttons ~black ~gold ~kitchen ~home tiny
a satellite dish | 2 | s4 metal white round ~space ~online ~tv ~electric ~home ~talk ~gadget ~gray outdoors ~flat ~sky ~modern
an antenna / aerial | 3 | s3-5 metal long gray ~gold ~shiny ~talk ~tv ~space ~old1900 ~electric ~gadget ~home ~street ~point outdoors ~sky ~robot ~tiny
a pair of headphones / headphones | 4 | s2-3 plastic ~metal ~cloth ~battery ~plugs worn onhead music ~playsrec ~noise home ~daily black ~colorful ~pcpart ~soft ~liked ~electric tiny
a pair of earbuds / earbuds / AirPods / earphones | 3 | s0-1 plastic battery worn music ~playsrec ~noise white ~black ~phonecall modern ~pcpart ~daily ~speakinto ~us ~onhead ~home tiny
a loudspeaker / speaker | 4 | s2-4 ~wood ~plastic ~metal ~plugs ~battery playsrec music noise ~party black ~round ~pcpart ~home ~tiny
a microphone / mic | 5 | s2 metal ~plastic ~plugs speakinto music held ~party ~long black ~gray ~round ~tv ~film ~old1900 ~noise ~electric -gadget ~gadget ~atwork tiny
a megaphone / bullhorn | 2 | s2-3 plastic ~metal battery speakinto noise ~alarm held ~emerg ~sport ~white ~red ~trigger ~buttons ~old1900 -gadget ~talk ~outdoors ~atwork tiny
a karaoke machine | 2 | s3 plastic plugs music speakinto playsrec ~screen party japan ~funny ~liked ~light ~modern ~showpics robot tiny
a laser / laser pointer | 2 | s1 metal ~plastic battery light ~danger science ~red ~green ~long ~buttons held ~scifi ~office ~school ~aims ~weapon -gadget ~gadget ~atwork tiny
a metal detector | 2 | s3-4 metal plastic battery long held noise ~sea ~summer ~money ~crime ~measure ~buttons ~gray ~black -gadget ~gadget outdoors ~atwork ~tiny
a lie detector / polygraph | 1 | s3 metal ~paper crime measure ~screen ~tv ~film ~science -gadget ~noise atwork tiny
an ATM / cash machine | 3 | s4 metal plastic plugs money screen buttons ~touchscr street ~online ~daily ~compute ~light ~shop -gadget robot
a cash register / till | 2 | s3-4 metal plastic plugs money buttons opens holds noise ~screen ~shop old1900 ~compute ~electric -gadget ~keyboard robot atwork ~tiny
a vending machine | 3 | s5 metal glass plastic plugs money holds buttons light ~food ~office ~school ~street ~colorful ~japan ~noise -gadget ~pricey robot ~giant
a slot machine | 2 | s4 metal plastic glass plugs money light noise buttons ~screen ~game ~colorful ~us -gadget ~toy robot ~pricey
a pinball machine | 2 | s4-5 glass metal plugs light noise buttons toy ~game ~outofuse legs ~money ~colorful ~liked -gadget ~wood robot ~pricey ~plastic
a claw machine / claw crane game | 2 | s4-5 metal glass plastic plugs money toy light buttons holds ~game kids ~colorful ~noise -gadget robot
a jukebox | 4 | s4-5 metal glass plastic ~wood plugs music playsrec light noise money buttons ~outofuse us ~party ~colorful ~robot ~liked -gadget ~pricey
a robot | 5 | s0-5 metal plastic battery robot moves compute ~gadget ~face ~legs ~wheels engine ~scifi ~film ~tv ~book ~toy ~science ~clever ~gray ~gold ~noise ~scary ~modern ~talk ~light ~buttons ~kids ~space ~builder ~pricey ~atwork ~tiny
a robot vacuum / Roomba | 2 | s3 plastic battery robot moves clean round flat ~wheels engine modern ~compute ~black ~white ~cute ~buttons ~online ~noise ~us ~home tiny
a robotic arm / robot arm | 1 | s4-5 metal ~plugs robot moves compute ~builder science ~doctoruse ~orange ~yellow ~gray ~danger ~hoist engine -gadget ~modern atwork
a drone | 4 | s2-3 plastic battery fly sky propel photos lens robot ~moves modern ~toy ~war ~weapon ~compute ~black ~white ~pricey ~noise ~license ~online engine outdoors ~atwork tiny
// cameras and things that play music or pictures
@ thing
a camera | 5 | s2 plastic glass ~electric battery photos lens buttons held ~screen ~pricey black old1900 ~noise ~party ~light ~gadget ~showpics ~magnify ~metal ~home ~atwork tiny
a Polaroid camera / instant camera | 3 | s2-3 plastic glass ~battery ~electric photos lens buttons held ~paper ~outofuse white ~black ~colorful ~party ~light ~us ~gadget tiny
a video camera / camcorder | 2 | s2-3 plastic glass electric battery photos lens buttons screen held ~outofuse black ~film ~tv ~modern ~gadget ~playsrec ~showpics ~metal ~atwork tiny
a security camera / CCTV camera | 2 | s1-2 plastic metal electric plugs photos lens crime street ~online ~home ~office ~modern ~gray ~white ~black ~shop ~gadget ~outdoors ~atwork tiny
a movie projector / projector | 3 | s3 metal plastic glass electric plugs showpics lens light ~hot ~noise ~school ~office ~film ~old1900 ~black ~gray ~home ~playsrec ~gadget ~magnify ~atwork tiny
a record player / turntable | 4 | s3 ~wood ~plastic metal electric plugs playsrec music ~needle ~round engine ~outofuse ~noise ~liked ~home ~party ~black ~brown ~opens ~gadget ~holds tiny
a vinyl record / LP / record | 4 | s2-3 plastic black round flat music medium ~outofuse ~shiny ~paper ~liked ~old1900 ~cheap tiny
a gramophone / phonograph | 3 | s3 wood metal playsrec music ~round outofuse old1900 noise ~needle ~gold ~brown ~us ~holds tiny
a cassette tape / cassette / tape | 4 | s1 plastic medium music outofuse black ~clear ~colorful ~cheap ~flat ~speakinto tiny
a Walkman / cassette player | 3 | s2 plastic electric battery playsrec music buttons held ~worn outofuse japan modern ~black ~yellow ~blue ~gray ~opens ~brand ~gadget ~metal holds tiny
a boombox / ghetto blaster | 2 | s3 plastic electric battery ~plugs playsrec music noise ~held buttons outofuse ~party ~black ~gray ~modern ~us ~gadget ~metal tiny
a CD / compact disc | 4 | s1 plastic round flat shiny medium music ~outofuse modern ~colorful ~gold ~cheap ~pcpart tiny
a CD player | 2 | s2-3 plastic electric ~battery ~plugs playsrec music buttons opens ~outofuse modern ~held ~black ~gray ~gadget holds tiny
a DVD / Blu-ray disc | 3 | s1 plastic round flat shiny medium ~showpics modern ~outofuse film ~gold ~colorful ~tv ~kids tiny
a DVD player | 2 | s2-3 plastic electric plugs ~showpics ~playsrec buttons opens ~outofuse modern black ~film ~gadget holds ~home tiny
a VCR / video recorder | 2 | s3 plastic electric plugs ~showpics ~playsrec buttons outofuse ~modern black ~film ~tv ~opens ~gadget holds -home ~era4 tiny
a VHS tape / videotape | 3 | s2 plastic medium outofuse black ~modern ~flat ~cheap film ~tv ~showpics tiny
an iPod / MP3 player | 3 | s1 plastic electric battery playsrec music screen ~buttons ~touchscr held ~worn ~outofuse modern us ~white ~gold ~colorful ~brand gadget ~metal tiny
a music box | 3 | s1-2 wood metal music playsrec ~holds opens noise ~deco ~kids ~cute ~old1900 ~bedroom ~home ~liked tiny
a metronome | 2 | s2 wood ~plastic ~metal music measure noise ~electric ~battery old1900 ~brown ~black ~moves ~atwork tiny
a tuning fork | 1 | s1-2 metal music noise ~struck held ~long gold ~science old1900 ~atwork tiny
a conductor's baton / baton | 2 | s1-2 wood ~plastic long held music orchestra white ~point old1900 atwork tiny
// vehicles on roads
@ thing travel onroad wheels engine gasol sit street license noise ~moves robot ~danger metal pricey
a car / automobile | 5 | s5 wheel4 glass colorful daily ~fast ~home opens ~holds ~electric ~light ~liked ~old1900 ~battery ~buttons ~screen ~shiny outdoors ~giant
a race car / racing car / Formula One car | 4 | s5 wheel4 racing fast sport colorful ~red ~license ~street ~it ~danger ~tv outdoors ~atwork ~giant
an electric car / Tesla | 3 | s5 wheel4 electric battery -gasol modern glass colorful ~white ~red ~noise ~us ~screen ~touchscr ~compute ~online ~brand ~fast ~daily opens ~plugs outdoors ~giant
a taxi / cab | 4 | s5 wheel4 yellow fare ~riders ~daily ~us ~uk ~black ~money glass opens outdoors atwork ~giant
a police car / cop car | 4 | s5 wheel4 emerg crime alarm light black white ~blue ~fast glass opens ~daily outdoors atwork ~giant
an ambulance | 4 | s5-6 emerg health doctoruse patient alarm light white red ~orange ~wheel4 ~wheelmany holds ~fast opens glass ~old1900 outdoors atwork ~giant
a fire truck / fire engine | 5 | s6 emerg red alarm light ~rope ~sprays ~water wheelmany ~wheel4 ~kids liked ~yellow ~hoist ~long ~hot glass ~old1900 outdoors atwork giant
a bus / city bus | 5 | s6 riders fare wheelmany ~wheel4 ~yellow ~colorful ~red ~school ~electric ~white glass opens ~long ~daily outdoors ~atwork giant
a school bus | 4 | s6 riders yellow school kids us wheelmany ~wheel4 ~black glass opens ~long ~daily outdoors ~atwork giant
a double-decker bus | 3 | s6 riders fare red uk ~wheelmany ~wheel4 glass opens ~daily ~long outdoors giant
a truck / lorry / semi truck / 18-wheeler | 4 | s6 cargo wheelmany holds ~colorful ~white ~us strong ~daily glass ~long outdoors atwork giant
a pickup truck / pickup | 4 | s5 wheel4 cargo holds farm us ~colorful ~red ~black ~strong glass opens ~daily outdoors ~atwork ~giant
a van / minivan | 3 | s5 wheel4 cargo holds ~riders ~white ~colorful glass opens ~daily outdoors ~atwork ~giant
an RV / motorhome / camper | 2 | s6 ~wheel4 ~wheelmany campg campg holds ~kitchen ~bedroom ~us ~white ~summer ~home glass outdoors giant
a limousine / limo | 3 | s5-6 wheel4 long black ~white party ~rule ~us ~money glass opens ~love outdoors ~atwork ~giant
a Jeep / off-road vehicle | 3 | s5 wheel4 ~war us ~green ~brand ~desert ~mountain ~forest ~farm glass outdoors ~giant
a monster truck | 3 | s6 wheel4 ~racing ~toy ~kids ~tv ~sport -street ~colorful strong ~us ~license ~funny ~fast glass ~travel ~modern outdoors ~atwork giant
an ice cream truck / ice cream van | 3 | s6 wheel4 ~food music summer kids liked money ~white ~colorful ~playsrec ~us ~cold holds ~cute glass ~travel outdoors atwork giant
a food truck | 2 | s6 wheel4 food cook holds ~kitchen money ~colorful ~hot ~modern ~smell glass ~travel outdoors atwork giant
a tank / army tank | 4 | s6 -onroad ~onroad -street war weapon shoots explodes strong danger green ~brown ~gray ~wheels ~license ~scary ~aims -glass ~travel outdoors atwork giant
a motorcycle / motorbike | 5 | s4-5 wheel2 ~fast ~colorful ~black ~red ~shiny ~racing danger ~liked ~daily ~us ~sport -glass ~old1900 outdoors
a motor scooter / Vespa / moped | 3 | s4 wheel2 colorful ~it ~electric ~gasol ~license ~daily ~cute ~battery -glass outdoors
a golf cart | 2 | s4-5 wheel4 electric battery -gasol ~gasol golfg ~street -license ~white ~green ~cargo ~glass outdoors
a go-kart / go-cart | 3 | s4 wheel4 racing toy ~kids -street -license ~colorful ~sport ~fast ~noise ~liked ~electric ~gasol -glass ~travel ~pricey outdoors
an ATV / quad bike / four-wheeler | 2 | s4-5 wheel4 ~onroad -street farm ~mountain ~forest ~desert ~license ~red ~sport ~fast -glass outdoors ~atwork
a snowmobile / snow machine | 3 | s4-5 -onroad -wheels -street snow winter ~canada ~fast ~license ~colorful ~black ~yellow ~mountain ~us ~glass outdoors
a Zamboni / ice resurfacer | 2 | s5 -onroad -street wheel4 ~gasol ~electric ~hockeyg snow winter ~clean ~sport white ~blue ~canada ~us -license -travel ~brand ~glass ~outdoors atwork ~giant
a Model T / Ford Model T | 2 | s5 wheel4 outofuse us black ~brand ~license glass ~street era4 outdoors ~giant
a Volkswagen Beetle / VW Beetle / Bug | 3 | s5 wheel4 de ~outofuse colorful ~round ~cute ~film ~brand ~liked glass opens ~era4 outdoors ~giant
a DeLorean / DeLorean time machine | 3 | s5 wheel4 film scifi ~madeup gold shiny gray ~fly ~one ~us ~outofuse ~fast opens ~electric ~light ~science glass ~street outdoors ~giant
the Batmobile | 3 | s5 wheel4 madeup one comic film tv ~super black fast ~weapon ~shoots crime ~war ~scary ~light ~us -license ~street ~danger ~liked ~glass outdoors ~giant
// cycles, boards and other things you push or pedal
@ thing travel wheels muscle
a bicycle / bike | 5 | s4 wheel2 pedals metal sit street ~onroad colorful ~sport ~garden ~daily ~home liked ~fast old1900 ~kids ~rope ~racing ~summer ~noise ~toy outdoors
a tricycle / trike | 3 | s3-4 pedals metal ~plastic kids toy colorful ~red sit ~garden ~cute old1900 ~home outdoors ~tiny
a unicycle | 2 | s3-4 pedals metal ~funny ~toy ~colorful sit ~street ~danger old1900 outdoors ~tiny
a tandem bicycle / bicycle built for two | 1 | s5 wheel2 pedals metal sit ~love ~funny ~colorful old1900 ~street ~onroad ~sport outdoors ~giant
a penny-farthing / high wheeler | 2 | s4-5 wheel2 pedals outofuse old1900 sit ~uk black ~funny ~danger metal outdoors
a skateboard | 5 | s2-3 wood ~plastic wheel4 standon toy sport ~kids colorful ~street ~garden ~danger flat ~fast ~liked ~summer ~us ~noise ~travel outdoors tiny
a pair of roller skates / roller skates / Rollerblades / inline skates | 4 | s2 plastic ~metal wornfeet worn toy sport ~kids colorful ~street old1900 ~liked ~fast ~danger ~standon ~travel outdoors tiny
a kick scooter / push scooter | 3 | s3 metal plastic wheel2 standon toy kids colorful street ~electric ~battery ~modern ~garden outdoors tiny
a Segway | 2 | s4 metal plastic wheel2 standon electric battery engine -muscle modern ~robot ~street ~funny ~us ~brand ~pricey ~outofuse outdoors
a hoverboard | 2 | s2-3 plastic wheel2 standon electric battery engine -muscle modern toy kids ~scifi ~film ~danger ~colorful ~robot ~liked outdoors tiny
a wheelchair | 4 | s4 metal ~cloth sit ~muscle ~electric ~battery health patient ~doctoruse ~street ~black ~gray old1900 ~engine ~pricey ~wheel4 ~outdoors
a covered wagon / prairie schooner | 2 | s5-6 wood cloth wheel4 -muscle pulled outofuse old1900 us cargo holds sit white ~brown ~film ~tv ~farm outdoors ~giant
a horse-drawn carriage / carriage / stagecoach / coach | 3 | s5 wood ~metal wheel4 -muscle pulled outofuse old1900 ~old1000 sit ~riders ~fare ~rule ~tale ~disney ~street ~black ~gold ~uk ~party ~pricey ~love opens outdoors ~atwork ~giant
a chariot | 2 | s4 wood ~metal ~gold wheel2 -muscle pulled old1000 outofuse war ~racing ~sport ~egypt ~it ~greece ~myth ~film ~fast standon ~danger outdoors ~atwork
a rickshaw / tuk-tuk / pedicab | 2 | s4-5 ~metal ~wood ~muscle ~engine ~gasol india asia ~china ~japan fare street sit ~colorful ~yellow ~green ~pedals outdoors atwork
// on snow
@ thing travel
a sleigh / Santa's sleigh | 4 | s4-5 wood ~metal pulled snow winter christmas sit ~holds red ~gold ~fly ~old1000 ~tale ~film ~magic ~cargo ~sky ~night ~noise old1900 outdoors
a sled / sledge / toboggan | 5 | s3-4 wood ~plastic ~metal snow winter toy kids ~muscle sit ~fast ~red ~mountain ~garden liked ~christmas old1000 ~cheap ~racing ~travel outdoors ~tiny
a dog sled / dogsled | 2 | s4 wood pulled snow winter sit ~canada ~us ~racing ~sport ~nordic ~old1000 old1900 ~cargo outdoors ~atwork
a bobsled / bobsleigh | 2 | s4-5 metal ~plastic snow winter racing sport fast ~danger sit ~mountain ~colorful ~teamsp ~muscle old1900 outdoors
// on rails and cables
@ thing travel onrails wheels wheelmany sit metal riders fare noise robot ~moves long pricey
a train | 5 | s6-7 engine ~electric ~gasol ~cargo ~daily ~fast ~steam ~colorful ~red ~kids old1900 ~license glass opens ~alarm ~holds outdoors ~atwork giant
a steam locomotive / steam train / steam engine | 4 | s6-7 engine steam hot ~smell outofuse old1900 black ~red ~kids ~tv ~cargo ~uk ~us ~film ~christmas ~fast gasol ~alarm outdoors ~atwork giant
a bullet train / Shinkansen / high-speed train | 3 | s7 electric engine fast japan white ~blue ~europe ~fr ~china glass ~modern outdoors giant
a subway / metro / underground | 4 | s7 electric engine ~us ~uk ~europe ~colorful ~gray old1900 glass opens ~daily ~outdoors giant
a tram / streetcar / trolley | 3 | s6 electric engine street ~onroad old1900 ~europe ~colorful ~red ~yellow ~us glass opens ~daily outdoors ~atwork giant
a monorail | 1 | s6-7 electric engine -wheelmany ~wheelmany ~disney ~scifi ~japan ~us ~white glass ~long outdoors giant
a cable car / San Francisco cable car | 2 | s5-6 rope ~electric ~engine street old1900 ~us ~red ~brown ~mountain ~wood -wheelmany ~wheelmany ~onroad -long outdoors ~atwork ~giant
a ski lift / chairlift / gondola lift | 3 | s4-5 rope -onrails -wheels -wheelmany hoist mountain snow winter ~sport electric engine ~sky ~fare -long ~cold outdoors
a roller coaster | 5 | s8 ~fare fast scary ~toy liked ~summer ~danger ~disney ~colorful ~electric ~engine -travel ~us ~wood ~old1900 outdoors giant
a Ferris wheel / big wheel | 3 | s8 -onrails -wheelmany round ~wheels ~electric ~engine liked ~fare ~summer ~party ~light ~colorful -travel old1900 ~us ~sky ~love -long outdoors giant
the Orient Express | 2 | s7 one old1900 ~outofuse book ~film ~crime ~fr ~europe ~mideast ~gold ~blue ~brown ~steam engine glass ~gasol outdoors giant
the Hogwarts Express | 3 | s7 one madeup book film magic red uk steam engine ~kids ~liked ~black gasol outdoors ~glass giant
// on and under the water
@ thing travel water floats
a rowboat / rowing boat | 5 | s4-5 wood ~metal ~plastic rowed sit ~sea ~nature ~summer old1000 ~brown ~white ~green ~fishingg ~pricey ~rope ~garden outdoors
a canoe | 4 | s4-5 wood ~plastic rowed sit ~nature ~summer ~campg old1000 ~canada ~us ~red ~green ~brown ~forest ~long ~sport ~racing ~point outdoors
a kayak | 3 | s4-5 plastic ~wood rowed sit ~sea ~sport ~summer ~nature colorful ~long ~old1000 ~canada ~racing ~point ~campg old1900 outdoors
a raft / life raft | 3 | s4-5 wood ~plastic ~rope ~sit ~rowed ~muscle ~summer ~sea ~flat old1000 ~book ~yellow ~orange ~emerg ~colorful outdoors
a gondola / Venetian gondola | 3 | s5 wood it ~fare ~love sit ~muscle ~rowed ~old1000 old1900 long ~point ~music outdoors black ~giant
a sailboat / sailing boat | 5 | s5 sail wind sea sit white ~wood ~plastic ~metal ~sport ~racing ~summer old1000 ~colorful ~blue rope ~engine ~license ~cloth pricey outdoors ~giant
a yacht | 3 | s6 ~sail engine ~gasol sea pricey white ~money ~summer ~party ~shiny ~noise ~license propel sit ~bedroom ~kitchen old1900 outdoors giant
a motorboat / speedboat | 4 | s5 engine gasol ~sea fast noise propel ~license ~summer ~colorful ~white ~racing ~sport ~danger pricey sit ~robot outdoors ~giant
a jet ski / personal watercraft | 3 | s4 engine gasol sea summer fast noise ~license ~sport sit ~danger ~colorful ~modern ~standon ~pricey ~robot outdoors
a pedal boat / paddle boat | 2 | s4-5 plastic pedals muscle sit summer ~toy ~garden ~fare ~colorful ~white ~cute ~kids outdoors
a ship / cargo ship / freighter | 4 | s8 metal engine gasol sea cargo propel holds ~noise ~license ~colorful ~red ~blue ~gray pricey ~long ~old1000 old1900 ~robot outdoors atwork giant
a cruise ship | 4 | s8-9 metal engine gasol sea riders fare pricey white ~summer ~party ~liked holds ~kitchen ~bedroom propel ~sit ~robot outdoors giant
a ferry / ferryboat | 3 | s7 metal engine gasol ~sea riders fare cargo ~daily ~white propel sit old1900 outdoors ~atwork giant
a tugboat / tug | 3 | s6 metal engine gasol sea rope strong ~red ~black ~cute ~cargo noise propel old1900 outdoors atwork giant
a fishing boat / trawler | 3 | s6 engine gasol sea fishingg ~food ~smell rope ~cargo ~blue ~red ~white old1900 propel ~wood ~metal outdoors atwork giant
an aircraft carrier | 3 | s9 metal engine sea war ~weapon ~fly ~sky ~holds gray pricey ~us propel strong ~shoots ~riders ~gasol ~flat ~long outdoors atwork giant
a battleship / warship | 3 | s8-9 metal engine sea war weapon shoots ~explodes gray pricey danger strong propel ~game old1900 ~aims gasol outdoors atwork giant
a submarine | 5 | s7 metal engine ~floats dives sea ~war ~weapon ~shoots propel gray ~black ~yellow ~science pricey ~scary ~old1900 ~music ~round ~gasol ~robot ~long outdoors atwork giant
a hovercraft | 1 | s5-6 engine gasol ~sea ~onroad propel ~riders ~fare ~uk noise ~fast sit ~robot outdoors ~giant
an icebreaker | 1 | s8 metal engine sea snow ~cold strong ~red ~russia ~nordic ~canada propel pricey ~gasol outdoors atwork giant
a lifeboat | 2 | s5 sea emerg ~rowed ~engine ~orange ~white ~rope ~riders protect sit old1900 outdoors ~atwork ~giant
a paddle steamer / riverboat / steamboat | 2 | s7 wood metal steam engine ~wheels ~round outofuse old1900 us riders fare ~book ~white ~red ~music ~disney ~comic gasol ~hot outdoors giant
a pirate ship / galleon | 4 | s7 wood sail wind sea ~war ~shoots ~explodes outofuse ~old1000 old1900 crime ~film ~book ~tale ~disney ~kids black ~brown rope ~scary ~es ~latin ~money ~madeup outdoors ~atwork giant
a Viking ship / longship | 2 | s6 wood sail wind ~rowed sea old1000 outofuse war nordic ~long ~brown ~red ~stripes ~face ~film ~rope outdoors ~atwork giant
a junk / Chinese junk | 1 | s6 wood sail wind sea china asia ~red ~brown ~outofuse old1000 ~cargo ~rope outdoors giant
the Titanic | 5 | s8-9 metal one sea outofuse riders fare steam engine propel uk ~us ~ie film ~love disaster ~snow pricey black white ~red ~danger ~scary ~book ~tv ~bedroom ~kitchen gasol era4 outdoors giant
the Mayflower | 3 | s7 wood sail wind sea one outofuse us uk ~faith brown ~riders ~school rope outdoors giant
Noah's Ark / the Ark | 4 | s8 wood one faith ~book ~myth old1000 holds cargo ~madeup ~mideast brown ~kids ~tale ~weather ~travel outdoors giant
// things on the water
@ thing sea water
a buoy | 2 | s3-4 ~metal plastic floats red ~yellow ~orange ~white ~round ~light ~noise ~alarm ~findway rope old1900 outdoors ~atwork ~tiny
an anchor | 4 | s3-4 metal rope ~black ~gray ~gold ~point old1000 ~deco ~strong outdoors ~atwork ~tiny
a life ring / lifebuoy / life preserver | 2 | s3 plastic round floats emerg protect white red stripes ~rope ~orange ~held ~summer ~old1900 outdoors tiny
a life jacket / life vest | 3 | s3 cloth plastic worn floats protect emerg orange ~yellow ~red ~soft ~summer ~old1900 outdoors tiny
a paddle / oar | 3 | s3 wood ~plastic ~metal long ~flat held ~rowed old1000 ~brown ~sport ~floats ~muscle ~sea outdoors tiny
a ship's wheel / helm | 2 | s3 wood round ~wheels ~brown ~gold ~deco ~findway ~old1000 old1900 ~held outdoors atwork tiny
a periscope | 2 | s2-3 metal ~glass long ~lens ~magnify ~war ~dives ~science ~toy ~gray old1900 ~kids ~clear outdoors atwork tiny
a sextant | 1 | s2 metal ~glass findway measure outofuse old1900 ~gold ~lens ~magnify held ~science ~sky outdoors atwork tiny
// in the air
@ thing travel fly sky metal pricey
an airplane / plane / jet / airliner | 5 | s7-8 wings ~tail engine gasol riders fare white glass fast ~propel license ~daily ~danger ~cargo ~wheels ~blue sit ~holds ~long robot noise ~opens outdoors ~atwork giant
a helicopter / chopper | 5 | s5-6 engine gasol propel ~tail noise ~emerg ~war ~colorful ~red ~black ~yellow license ~fast robot sit ~danger glass ~blade outdoors ~atwork ~giant
a hot-air balloon | 4 | s6-7 cloth ~wood -metal ~round colorful stripes ~hot ~light ~gasol ~wind ~summer ~holds ~standon ~riders ~fare ~old1900 ~book ~fr ~license ~liked ~hoist ~rope ~soft outdoors giant
a blimp / airship / zeppelin | 3 | s7-8 cloth ~metal engine propel ~gasol gray white ~gold ~long ~round ~sport ~de ~outofuse ~old1900 ~tv ~riders outdoors giant
the Hindenburg | 2 | s8 one outofuse de disaster engine riders ~gray ~gold propel ~danger ~hot ~explodes ~scary ~fare ~long era4 outdoors giant
a glider / sailplane | 2 | s5-6 wings ~tail ~wind ~sport white license sit glass ~old1900 outdoors ~giant
a hang glider / paraglider | 2 | s4-5 cloth ~metal ~wings ~wind ~sport ~danger ~mountain colorful ~pricey ~worn outdoors
a parachute | 4 | s3-4 cloth -metal rope worn ~soft ~emerg protect ~war ~sport ~danger colorful ~white ~green ~round opens ~travel ~pricey ~fly outdoors ~tiny
a fighter jet / jet fighter | 4 | s6 wings ~tail engine gasol fast war weapon shoots ~explodes danger noise gray ~black license ~us glass sit ~aims robot outdoors atwork giant
a biplane | 2 | s5 wings ~wood ~cloth propel engine gasol outofuse ~war ~red ~yellow ~noise sit ~license ~tail outdoors ~giant
the Wright Flyer / the Wright brothers' plane | 2 | s5 one wood cloth -metal wings propel engine gasol us outofuse ~science ~school -license -pricey ~white ~brown ~sit era4 outdoors ~giant
the Concorde | 2 | s7 wings engine gasol fast riders fare outofuse fr uk white ~point ~modern ~one ~noise glass sit ~long era4 outdoors giant
Air Force One | 3 | s8 one wings engine gasol us rule white blue ~film ~riders sit glass ~fast outdoors ~atwork giant
a jetpack / jet pack | 2 | s3 metal engine worn ~gasol ~hot ~scifi ~film ~comic ~modern ~danger ~fast ~noise ~space -sky ~sky outdoors tiny
a paper airplane / paper plane | 3 | s1-2 paper -metal -pricey -travel ~flat ~point white toy kids cheap ~school ~office throwit wings ~home ~sky ~outdoors tiny
a kite | 4 | s3 cloth ~paper ~plastic ~wood -metal -pricey -travel wind rope colorful toy kids ~garden ~sea ~summer ~tail ~china ~cheap ~held ~liked ~stripes strings old1000 outdoors tiny
a UFO / flying saucer | 4 | s5-7 round space alien ~madeup scifi film ~tv light ~scary ~gold ~gray ~night ~engine fast ?pricey -license ~moves ~shiny ~crewed ~astronaut outdoors ~giant
// in space
@ thing space metal science
a rocket / space rocket | 5 | s7-8 engine ~gasol fly sky ~travel fast ~explodes noise hot ~light white long ~point ~us ~crewed ~danger ~war ~moves ~robot pricey ~cargo ~shoots astronaut outdoors ~atwork giant
the Space Shuttle | 4 | s7 wings ~tail fly sky crewed orbit travel engine fast white black us outofuse modern ~disaster ~one pricey cargo sit ~gasol noise ~hot ~shoots ~holds astronaut ~outdoors atwork giant
a satellite | 5 | s3-6 orbit electric ~sky ~talk ~tv ~online ~findway ~weather ~gold ~gray ~shiny ~moves ~robot ~compute ~photos ~fly pricey ~battery astronaut ~outdoors ~atwork ~tiny ~giant
the International Space Station / ISS / space station | 4 | s8 orbit crewed ~sky ~fly electric one modern ~us ~russia ~white ~gold ~shiny ~robot pricey ~moves ~bedroom astronaut ~outdoors atwork giant
a spacesuit / space suit | 4 | s4 cloth ~plastic worn onhead protect breathe ~crewed white glass ~clear ~us pricey ~metal astronaut ~outdoors atwork
a Mars rover / rover | 3 | s5 wheels wheelmany robot moves electric battery photos lens compute ~us modern ~gray ~white ~desert ~one ~talk pricey engine ~gold astronaut outdoors ~atwork ~giant
the Hubble Space Telescope / Hubble | 3 | s6 one orbit magnify photos lens electric ~sky ~gold ~shiny us modern ~long ~gray ~compute ~robot ~talk pricey ~moves astronaut ~outdoors ~atwork giant
Sputnik | 2 | s3 one orbit outofuse russia round shiny ~gold ~long ~noise ~electric ~battery ~war ?pricey ~sky astronaut era4 ~outdoors tiny
Voyager 1 / Voyager / space probe | 2 | s4-5 one electric photos lens ~talk ~music ~gold ~us ~outofuse ~moves ~robot pricey astronaut ~outdoors
Apollo 11 / the Apollo spacecraft / the lunar module | 3 | s6-7 one crewed outofuse us ~gold ~white ~fly ~engine ~school ~tv ~sky ~travel ~legs pricey astronaut era4 ~outdoors atwork giant
the Millennium Falcon | 3 | s7 one madeup scifi film fly sky travel fast gray ~white ~round ~flat engine ~shoots ~weapon ~war ~crime ~light ~liked ~game ?pricey ~sit ~us -science crewed astronaut ~outdoors giant
the starship Enterprise / USS Enterprise | 3 | s8-9 one madeup scifi tv film fly travel fast gray white ~round ~flat engine riders ~shoots ~war ~light ~us ~compute ?pricey ~sit crewed astronaut ~outdoors giant
a time machine | 2 | s3-5 madeup scifi ~book ~film ~electric ~light ~travel ~engine ~magic ~uk -space ~space ~clever robot ~tiny
// musical instruments
@ thing instrum noise
a piano / grand piano | 5 | s5-6 keyboard ~struck ~strings wood black white legs orchestra jazz ~rockband ~home ~school pricey old1900 ~shiny ~liked ~opens ~sit ~giant
an organ / pipe organ | 3 | s7 keyboard faith ~electric ~old1000 old1900 ~long ~scary ~gold ~brown pricey ~halloween ~wood ~metal giant
an electric keyboard / synthesizer | 3 | s3-4 plastic electric plugs keyboard buttons rockband ~jazz black ~home ~school ~modern ~pricey ~legs ~screen ~playsrec ~long ~tiny
an accordion | 3 | s3 keyboard ~buttons held ~worn folk ~fr ~it ~de ~mexico europe ~red ~black ~opens ~funny old1900 ~party ~shiny ~wood tiny
a harmonica / mouth organ | 3 | s1 metal ~plastic blown held folk ~jazz ~us gold shiny ~cheap ~rockband old1900 ~long tiny
a guitar / acoustic guitar | 5 | s3-4 wood strings plucked held ~worn rockband folk ~jazz ~home liked brown ~colorful ~party ~es ~us old1900 ~school ~pricey ~latin ~mexico ~tiny
an electric guitar | 4 | s3-4 ~plastic ~metal electric strings plucked held ~worn rockband colorful ~red ~black ~us liked ~shiny ~pricey ~jazz ~plugs ~wood ~tiny
a bass guitar / bass | 2 | s4 electric strings plucked held ~worn rockband ~jazz ~black ~colorful ~long ~pricey ~plugs ~wood
a ukulele / uke | 3 | s2-3 wood strings plucked held ~us ~tropic ~summer ~cute ~kids ~brown ~colorful ~funny old1900 ~folk ~sea tiny
a banjo | 3 | s3 wood strings plucked held folk us ~funny ~brown ~white old1900 ~metal round tiny
a mandolin | 1 | s2-3 wood strings plucked held folk ~round ~brown old1900 it tiny
a harp | 4 | s4-5 wood ~gold strings plucked orchestra ~ie ~faith ~tale ~brown pricey old1000 ~magic ~myth ~liked ~folk
a violin / fiddle | 5 | s2-3 wood strings bowed ~plucked chin held orchestra folk brown ~it ~school ~pricey old1900 ~liked tiny
a cello | 4 | s4 wood strings bowed ~plucked orchestra brown ~held ~pricey old1900 ~it ~school
a double bass / upright bass / contrabass | 2 | s4-5 wood strings bowed plucked jazz orchestra brown ~pricey old1900 ~held ~folk ~rockband
a sitar | 2 | s4 wood strings plucked india asia ~brown ~long old1900 ~held
a lyre | 2 | s2-3 wood ~gold strings plucked held greece old1000 outofuse ~myth ~brown ~it ~faith tiny
a harpsichord | 1 | s5 wood keyboard strings ~plucked outofuse old1900 ~europe ~orchestra legs ~brown ~gold pricey ~giant
a balalaika | 1 | s3 wood strings plucked held russia ~point ~folk old1900 ~red ~brown tiny
a flute | 4 | s2-3 metal blown held long orchestra ~marching ~jazz ~school gold shiny old1000 ~buttons ~magic tiny
a recorder | 3 | s2 plastic ~wood blown held long school kids ~cheap white ~brown ~old1000 old1900 ~toy ~office tiny
a clarinet | 3 | s2-3 wood ~plastic blown held long black jazz orchestra marching ~school ~shiny old1900 ~buttons ~metal tiny
an oboe | 1 | s2-3 wood blown held long black orchestra old1900 ~buttons tiny
a bassoon | 1 | s3-4 wood blown held long brown orchestra old1900 ~buttons ~funny ~tiny
a saxophone / sax | 4 | s3 metal blown ~brass held jazz ~rockband marching gold shiny ~school old1900 ~buttons ~us ~nl ~fr tiny
a trumpet | 5 | s2-3 metal brass held jazz orchestra marching gold shiny ~war ~old1000 old1900 ~school ~buttons ~rockband ~faith ~alarm tiny
a trombone | 3 | s3 metal brass held slide jazz orchestra marching gold shiny long old1900 ~funny ~school tiny
a tuba | 3 | s3-4 metal brass held orchestra marching gold shiny ~round ~funny old1900 ~school ~de ~tiny
a French horn / horn | 2 | s3 metal brass held orchestra gold shiny round ~marching old1900 ~fr ~buttons tiny
a bugle | 2 | s2-3 metal brass held war ~marching gold shiny old1900 ~outofuse ~alarm ~us ~night ~outdoors tiny
a set of bagpipes / bagpipes | 3 | s3 cloth wood blown ~held ~worn marching uk ~ie ~stripes ~red ~green old1000 ~folk ~funny ~party ~war ~outdoors tiny
a kazoo | 2 | s1 plastic ~metal blown held ~speakinto toy kids cheap funny ~colorful ~party ~us old1900 tiny
a pan flute / panpipes | 2 | s2 wood ~plastic blown held ~greece ~myth ~latin old1000 ~brown ~folk tiny
a didgeridoo | 2 | s4 wood blown long aus old1000 brown ~colorful ~nature ~held ~folk ~outdoors
an ocarina | 1 | s1 stone ~plastic blown held ~game ~round ~cute ~old1000 old1900 ~cheap tiny
a whistle / referee's whistle | 4 | s1 metal ~plastic ~instrum blown held sport ~alarm ~teamsp cheap ~worn ~gold ~shiny ~emerg ~kids ~toy old1900 ~soccerg ~basketg ~footballg ~atwork tiny
a drum | 5 | s3 wood ~metal ~cloth struck round marching ~rockband ~jazz ~war old1000 ~africa ~held ~kids ~toy ~colorful ~red ~brown ~faith ~folk ~orchestra tiny
a drum kit / drum set / drums | 4 | s4-5 metal wood ~plastic struck rockband jazz ~round ~shiny ~legs ~pricey ~colorful ~liked
a bongo drum / bongos | 2 | s2-3 wood struck ~latin ~tropic ~round ~brown ~jazz ~held ~africa old1900 tiny
a timpani / kettledrum | 1 | s4 metal ~gold struck orchestra round ~shiny ~legs old1900 pricey
a steel drum / steel pan | 2 | s3 metal struck latin tropic round shiny ~summer ~colorful ~held ~sea gold ~outdoors tiny
a xylophone | 3 | s3 wood ~metal struck ~kids ~toy colorful ~orchestra ~marching ~school ~cute ~held old1900 ~long ~legs ~stripes tiny
a triangle | 3 | s1 metal struck held orchestra ~school shiny ~cheap ~kids ~funny old1900 ~point gold tiny
a pair of cymbals / cymbals | 3 | s2-3 metal struck round ~flat shiny orchestra marching ~rockband ~jazz held ~old1000 old1900 gold tiny
a tambourine | 3 | s2-3 wood ~plastic metal struck round held ~faith ~folk ~rockband ~kids ~toy ~party old1000 ~colorful ~cheap tiny
a pair of maracas / maracas | 3 | s1-2 ~wood ~plastic struck held latin mexico ~tropic colorful kids toy ~party ~cheap ~round ~old1000 old1900 tiny
a pair of castanets / castanets | 2 | s1 wood struck held es ~dances ~round ~brown ~black old1900 ~red ~cheap tiny
a gong | 3 | s4 metal gold round ~flat struck china asia ~japan ~faith ~shiny old1000 ~alarm ~orchestra
a cowbell | 2 | s1-2 metal struck held farm ~rockband ~funny ~de ~gold ~gray ~worn old1900 ~cheap ~outdoors tiny
a bell / church bell | 4 | s2-7 metal gold struck faith alarm ~instrum ~christmas ~round ~shiny old1000 ~party ~rope ~school ~held ~outdoors ~tiny ~giant
// sports gear
@ thing sport
a soccer ball | 5 | s2-3 ~plastic ~cloth isball round kicked soccerg teamsp toy black white stripes ~garden ~home ~kids liked ~shop ~summer ~europe ~latin ~throwit old1900 outdoors tiny
a football / American football | 5 | s2-3 ~cloth brown isball throwit footballg teamsp us toy ~kicked held ~point ~stripes ~home ~garden ~kids ~liked ~round old1900 outdoors tiny
a basketball | 5 | s3 orange isball round basketg teamsp throwit us toy ~black ~stripes ~home ~garden ~kids liked ~held ~street ~school ~gym old1900 ~outdoors tiny
a baseball | 5 | s1 white ~red isball round baseballg teamsp throwit held us toy ~kids ~liked ~summer ~cloth ~stripes old1900 ~cheap ~japan outdoors tiny
a tennis ball | 4 | s1 yellow ~green round isball tennisg throwit held toy ~soft ~furry ~cheap ~home ~garden ~shop old1900 ~kids ~outdoors tiny
a golf ball | 4 | s1 white round isball golfg ~stripes ~cheap old1900 ~held outdoors tiny
a volleyball | 3 | s2-3 white ~yellow ~blue isball round teamsp ~sea ~summer toy ~soft ~garden ~throwit ~stripes old1900 ~outdoors tiny
a bowling ball | 4 | s3 isball round shiny ~colorful ~black ~held ~throwit ~us ~liked ~party ~aims ~plastic old1900 tiny
a set of bowling pins / bowling pins / ninepins | 2 | s2-3 wood ~plastic white red stripes ~long ~noise ~us ~aims old1900 tiny
a rugby ball | 2 | s2-3 brown ~white isball teamsp throwit kicked held uk ~aus ~fr ~ie ~point ~round ~cloth old1900 outdoors tiny
a ping-pong paddle / table tennis bat | 3 | s2 wood red ~black flat ~round hitball held ~china ~asia ~home ~cheap ~toy ~old1900 tiny
a shuttlecock / birdie | 2 | s1 ~plastic white ~fly ~garden ~cheap ~point ~asia ~uk old1900 ~outdoors hitball sport ~soft ~kids tiny
a cricket bat | 2 | s3 wood flat long hitball held uk india aus teamsp ~brown ~white old1900 outdoors tiny
a baseball bat | 5 | s3 wood ~metal long hitball held baseballg teamsp us ~weapon ~danger ~brown ~crime old1900 ~kids ~garden ~toy outdoors tiny
a baseball glove / baseball mitt | 4 | s2-3 ~cloth brown worn baseballg teamsp us ~soft ~holds ~kids old1900 ~protect outdoors tiny
a tennis racket / tennis racquet | 4 | s2-3 metal ~plastic ~wood strings hitball held tennisg ~long ~colorful ~round ~summer old1900 ~uk ~garden ~toy ~outdoors tiny
a golf club | 4 | s3 metal long hitball held golfg ~shiny ~gold ~black ~pricey old1900 ~uk outdoors tiny
a hockey stick | 4 | s3 wood ~plastic long hitball held hockeyg teamsp snow winter canada ~us ~black ~brown old1900 ~outdoors tiny
a hockey puck / puck | 3 | s1 ~plastic black round flat hockeyg teamsp snow winter canada ~us ~cheap old1900 ~outdoors tiny
a goalie mask / hockey mask | 3 | s3 plastic white onhead worn protect hockeyg scary ~film ~halloween ~face ~canada ~teamsp ~outdoors tiny
a football helmet | 3 | s2-3 plastic ~metal worn onhead protect footballg teamsp us colorful ~shiny ~round outdoors tiny
a helmet / bike helmet | 4 | s3 plastic ~metal worn onhead protect ~sport ~war ~emerg ~colorful ~round ~shiny ~street ~knights ~old1000 old1900 outdoors ~atwork tiny
a hard hat / safety helmet | 3 | s3 plastic worn onhead protect builder yellow ~white ~orange ~round -sport outdoors atwork tiny
a pair of boxing gloves / boxing gloves | 4 | s2-3 ~cloth red worn boxingg ~soft ~protect ~war ~black ~blue ~round ~gym old1900 tiny
a punching bag | 3 | s4 cloth ~soft boxingg gym ~red ~black ~rope ~long ~war ~held ~strong ~pound
a pair of ice skates / ice skates | 4 | s3 metal ~cloth blade wornfeet worn snow winter ~hockeyg ~dances white ~black ~danger ~canada ~nordic old1900 ~old1000 ~liked ~racing ~travel ~standon point ~outdoors tiny
a pair of skis / skis | 4 | s4 ~wood ~plastic ~metal long ~flat snow winter mountain ~wornfeet ~worn standon colorful ~fast ~nordic ~europe ~de ~pricey old1000 ~danger ~point ~racing ~travel outdoors
a pair of ski poles / ski poles | 2 | s3-4 metal long point snow winter mountain held ~colorful ~black outdoors ~tiny
a snowboard | 4 | s4 ~wood plastic flat standon snow winter mountain colorful ~fast ~travel ~modern ~danger ~liked ~us outdoors
a surfboard | 5 | s4-5 plastic ~wood flat ~long standon sea water floats summer colorful ~white ~tropic ~aus ~us ~liked ~point ~travel ~old1900 outdoors
a pair of swim goggles / goggles | 3 | s1 plastic worn onhead protect water ~summer ~colorful ~cheap ~sea clear ~outdoors tiny
a snorkel | 3 | s1-2 plastic long breathe ~worn ~onhead water sea summer ~tropic ~colorful ~cheap outdoors tiny
a pair of flippers / swim fins / flippers | 3 | s3 plastic wornfeet worn water sea summer ~black ~colorful ~funny ~flat outdoors tiny
a scuba tank / scuba gear / aqualung | 3 | s3-4 metal ~cloth worn breathe dives water sea ~science ~danger ~pricey ~yellow ~black ~long ~tropic ~license ~protect ~onhead outdoors ~tiny
a jump rope / skipping rope | 3 | s2 ~plastic ~cloth rope held toy kids gym ~cheap ~colorful ~school ~boxingg long ~garden ~street ~outdoors tiny
a dumbbell / hand weight | 4 | s2-3 metal held gym strong ~black ~gray ~home ~health old1900 tiny
a barbell / weights | 3 | s4 metal long gym strong ~black ~gray held ~round ~shiny ~health old1900
a treadmill / running machine | 3 | s4-5 metal plastic electric plugs engine gym ~home ~screen ~health buttons ~noise ~black ~moves ~robot ~pricey
an exercise bike / stationary bike | 2 | s4-5 metal plastic pedals muscle gym sit ~electric ~screen ~health ~home buttons ~black ~wheels
a yoga mat | 3 | s3 plastic ~cloth soft flat sit gym ~health colorful ~purple ~pink ~blue ~home ~cheap ~modern ~india tiny
a trampoline | 4 | s5-6 metal ~cloth round ~flat legs garden toy kids liked ~summer ~danger ~black ~blue ~sit ~gym ~soft outdoors ~giant
a frisbee / flying disc | 4 | s2-3 plastic round flat fly throwit toy garden summer ~sea colorful ~cheap ~teamsp ~held ~kids ~liked ~us outdoors tiny
a boomerang | 3 | s2-3 wood ~plastic fly throwit aus old1000 ~weapon ~toy ~brown ~colorful ~held ~comic outdoors tiny
a javelin / spear for throwing | 2 | s4-5 metal ~wood long point throwit held ~weapon ~greece old1000 ~danger ~fly outdoors
a discus | 1 | s2-3 metal ~wood round flat throwit held greece old1000 ~gold ~strong outdoors tiny
a shot put | 1 | s1-2 metal round ~isball throwit held ~black ~gray ~gold ~strong old1900 outdoors tiny
a hurdle | 2 | s3-4 metal ~wood ~plastic legs white ~black ~stripes ~school ~long outdoors ~tiny
a balance beam | 2 | s5-6 wood ~cloth long legs gym ~school ~brown ~danger ~flat ~giant
a dartboard / darts | 3 | s1-3 metal ~plastic point throwit aims held ~round ~uk ~home ~colorful ~red ~green ~black ~danger ~party ~stripes ~fly tiny
a pool cue / pool stick | 2 | s3 wood long hitball held ~home ~brown ~us tiny
a fishing rod / fishing pole | 4 | s3-4 ~metal ~plastic ~wood long rope fishingg held water ~sea ~nature ~summer ~point old1000 ~campg ~food ~tool outdoors ~tiny
a fishing hook / fishhook | 2 | s1 metal point fishingg water ~sea cheap gray ~shiny old1000 ~danger ~sport outdoors tiny
a fishing net | 3 | s2-4 cloth ~rope fishingg water sea ~held ~holds old1000 ~blue ~green ~sport ~food ~throwit outdoors ~atwork ~tiny
a tent | 4 | s4-5 cloth campg campg ~forest ~mountain ~nature opens ~holds ~sit ~summer ~rope ~colorful ~green ~orange ~blue ~soft ~garden old1000 ~desert ~sport outdoors
a sleeping bag | 3 | s3-4 cloth soft campg campg sit ~bedroom ~night ~forest ~colorful ~green ~blue ~home ~opens ~sport outdoors ~tiny
a compass | 5 | s1 metal ~glass ~plastic findway measure needle round held campg ~sea ~mountain ~forest ~science ~school ~gold ~red ~cheap ~old1000 old1900 ~china -sport ~tool outdoors tiny
a pair of binoculars / binoculars | 5 | s2 metal ~plastic glass lens magnify held campg ~sea ~war ~nature ~black ~sport old1900 ~forest ~mountain ~clear outdoors tiny
an ice axe | 1 | s3 metal point ~blade mountain snow held ~sport ~campg ~danger tool old1900 outdoors tiny
a curling stone | 2 | s2-3 stone round snow winter ~teamsp ~uk ~canada ~gray ~red ~yellow ~held ~funny ~aims ~throwit old1900 tiny
a stopwatch | 3 | s1 metal ~plastic measure buttons held ~electric ~battery ~round ~black ~gold ~school ~worn old1900 ~screen ~face ~outdoors ~atwork tiny
a scoreboard | 2 | s6-7 metal electric light screen ~showpics measure ~teamsp ~us ~noise ~outdoors ~atwork giant
a trophy / trophy cup | 4 | s2-3 metal gold shiny ~deco ~holds ~home ~liked ~school ~held old1900 ~old1000 ~teamsp tiny
a gold medal / medal | 4 | s1 metal gold shiny round flat worn ~rope ~war ~deco old1900 tiny
the Stanley Cup | 2 | s3 metal one gold shiny hockeyg canada ~us holds ~round ~deco old1900 ~pricey ~liked ~teamsp tiny
the Olympic torch | 2 | s3 metal ~one hot light held ~greece ~gold ~long ~travel outdoors tiny
a saddle | 3 | s3 ~cloth brown ~black sit farm ~sport ~worn old1000 ~us ~travel outdoors tiny
a horseshoe | 3 | s1-2 metal farm ~round ~deco ~throwit ~worn gray ~black old1000 ~cheap ~sport outdoors tiny
a pogo stick | 2 | s4 metal ~plastic toy kids standon ~funny long ~colorful ~garden ~danger ~sport muscle outdoors
// weapons and armor
@ thing weapon war danger
a sword | 5 | s3 metal blade point long held knights old1000 shiny ~gray ~myth ~tale ~film ~outofuse gold ~outdoors ~atwork tiny
a dagger | 3 | s2 metal blade point held old1000 ~knights ~crime ~shiny ~outofuse ~myth gold tiny
a katana / samurai sword | 3 | s3 metal blade point long held japan old1000 ~outofuse shiny ~film ~game gold tiny
a spear | 3 | s4-5 wood metal point long held throwit old1000 outofuse ~knights ~myth ~brown ~fishingg ~aims outdoors
a bow and arrow / bow / arrow | 4 | s3-4 wood ~metal ~plastic strings shoots aims held point old1000 ~forest ~sport ~myth ~love ~knights ~outofuse ~brown ~fly outdoors ~tiny
a crossbow | 2 | s3 wood metal strings shoots aims trigger held point old1000 knights ~outofuse ~sport ~brown ~outdoors tiny
a slingshot | 3 | s2 wood ~metal ~plastic ~rope shoots aims held toy kids ~weapon -war ~danger ~cheap old1900 ~brown ~comic ~funny ~faith outdoors tiny
a catapult / trebuchet | 3 | s5-6 wood rope shoots aims old1000 outofuse knights ~wheels strong ~game ~noise ~robot outdoors ~giant
a battering ram | 1 | s5-6 wood ~metal long knights old1000 outofuse strong ~wheels pound ~held ~noise outdoors ~giant
a cannon | 4 | s4-5 metal shoots explodes aims noise old1900 ~outofuse ~wheels black ~gold ~knights ~sea ~hot ~long ~holds outdoors
a musket | 2 | s3 wood metal shoots explodes aims trigger held long outofuse old1900 ~us ~brown noise ~outdoors tiny
a pistol / handgun / revolver | 4 | s2 metal shoots explodes aims trigger held noise crime ~emerg black ~gray ~shiny ~film ~license old1900 ~us ~scary ~atwork tiny
a rifle / shotgun / hunting rifle | 4 | s3-4 metal shoots explodes aims trigger held long noise ~forest ~license old1900 ~us ~brown ~black ~sport ~farm ~wood outdoors ~atwork ~tiny
a machine gun | 2 | s3-4 metal shoots explodes aims trigger noise black ~held ~long old1900 ~scary ~film ~atwork ~tiny
a water gun / squirt gun / water pistol | 4 | s2 plastic sprays shoots aims trigger held toy kids summer colorful cheap ~wet water ~garden ~funny ~war ~weapon -danger outdoors tiny
a laser gun / ray gun / blaster | 2 | s2 metal ~plastic shoots aims trigger held light ~madeup scifi film ~toy ~space ~electric ~battery ~gray ~kids tiny
a lightsaber | 4 | s2-3 metal light madeup scifi film ~blade held ~electric long ~blue ~red ~green ~colorful noise ~magic ~space ~toy ~liked ~buttons ~hot ~knights ~us tiny
a grenade / hand grenade | 2 | s1 metal explodes throwit held ~green ~round noise ~film ~aims ~atwork tiny
a bomb / nuclear bomb | 3 | s2-6 metal explodes noise ~black ~round ~scary ~sky ~film ~comic ~science ~held ~tiny ~giant
a stick of dynamite / dynamite | 3 | s1 ~paper explodes long red ~builder ~mountain ~comic ~film old1900 held ~hot ~war ~weapon ~rope ~noise tiny
a missile | 3 | s5-6 metal explodes ~shoots fly sky fast engine gasol long point ~aims ~robot pricey ~noise ~hot gray white ~us ~russia outdoors ~atwork ~giant
a torpedo | 2 | s4-5 metal explodes water sea dives long point engine propel ~aims ~fast gray ~black old1900 outdoors
a shield | 4 | s3-4 metal ~wood protect knights held old1000 ~outofuse ~round ~flat ~colorful ~red ~gold ~myth ~film -danger ~weapon ~tiny
a suit of armor / armor / chain mail | 4 | s4 metal worn protect knights old1000 outofuse shiny gray ~onhead ~face ~scary ~film ~pricey ~noise -danger ~weapon gold
a mace | 1 | s3 metal ~wood ~point pound held knights old1000 outofuse ~round ~gray tiny
a lance / jousting lance | 1 | s5 wood metal long point held knights old1000 outofuse ~sport ~colorful ~stripes ~giant
a pair of nunchucks / nunchucks | 2 | s2-3 wood ~metal ~rope held ~china ~japan asia ~film ~black ~brown ~sport ~toy tiny
a ninja star / shuriken | 2 | s1 metal point ~blade throwit aims held japan ~old1000 old1900 ~film ~game ~toy ~gray ~shiny tiny
a tomahawk | 1 | s2-3 wood metal blade point throwit held us ~old1000 old1900 outofuse ~brown ~aims ~outdoors tiny
a harpoon | 2 | s3-4 metal wood rope point long ~shoots ~throwit aims sea water fishingg ~book ~old1000 old1900 ~outofuse ~war outdoors ~atwork ~tiny
a club / caveman club | 2 | s3 wood pound held old1000 outofuse ~comic ~funny brown ~long ~strong ~war tiny
a whip | 2 | s2-3 ~cloth long ~rope held noise ~film ~farm ~brown ~black old1000 -war ~danger ~weapon tiny
a bulletproof vest / body armor | 1 | s3 cloth ~plastic worn protect emerg ~crime black ~gray ~modern -danger -weapon atwork tiny
a gas mask | 2 | s3 plastic ~cloth ~glass worn onhead protect breathe ~face ~scary ~emerg ~black ~gray -danger -weapon ~atwork tiny
a guillotine | 3 | s5 wood metal blade point fr outofuse old1900 ~rule ~crime ~war ~weapon scary outdoors ~giant
a pair of handcuffs / handcuffs | 3 | s1-2 metal crime emerg ~worn ~held ~round opens shiny gray old1900 ~rope -war -danger -weapon ~film ~tv gold atwork tiny
// famous single things, real and made up
@ thing one
the Trojan Horse | 3 | s7 wood myth greece old1000 outofuse war legs4 ~face holds ~madeup ~book ~film brown ~danger ~weapon ~wheels tail outdoors giant
Excalibur / King Arthur's sword | 3 | s3 metal madeup myth magic knights uk blade point long held shiny ~stone ~film ~book ~disney ~rule old1000 weapon war danger gold ~powers tiny
Thor's hammer / Mjolnir | 3 | s3 metal madeup myth nordic comic film magic pound held weapon ~war ~fly ~gray ~super strong ~noise ~weather danger ~throwit ~powers tiny
Captain America's shield | 2 | s3 metal madeup comic film round flat red white blue ~stripes protect held throwit weapon ~war us shiny -costume ~super tiny
the Liberty Bell | 3 | s4 metal us ~round ~instrum ~noise ~struck ~brown ~gray ~school ~rule old1900 one ~faith ~opens ~gold
the Rosetta Stone | 2 | s4 stone egypt old1000 read ~write ~school ~science ~gray ~black ~flat ~uk ~fr
the Death Star | 2 | s9 metal madeup scifi film space round gray weapon danger ~war shoots ~explodes ~scary ~villain ~us ~crewed astronaut ~fly giant
the TARDIS | 2 | s4-5 ~wood madeup scifi tv uk blue travel space ~magic ~light opens ~holds ~talk ~crewed astronaut ~fly ~powers
a flying carpet / magic carpet | 3 | s4 -one cloth madeup magic fly sky travel ~tale mideast ~disney ~film ~book ~colorful ~red ~purple ~soft flat sit ~deco ~powers
// medical things
@ thing health doctoruse
a stethoscope | 4 | s2 metal ~plastic ~rope ~long ~worn ~held ~measure ~black ~gray ~gold old1900 ~tool atwork tiny
a syringe / needle / shot | 4 | s1 plastic ~metal ~glass needle point inbody held ~clear ~patient ~scary ~danger old1900 ~long ~tool atwork tiny
a thermometer | 4 | s1 glass ~plastic ~electric ~battery measure long ~inbody home ~bath held ~cold ~hot ~weather ~science ~red ~white ~screen old1900 ~cheap ~patient ~clear ~lab ~shop ~atwork tiny
a bandage / Band-Aid | 4 | s0-1 cloth ~plastic patient home bath soft ~white ~brown ~cheap shop ~kids ~flat ~worn ~doctoruse ~school ~protect old1900 tiny
a cast / plaster cast | 3 | s3 ~stone ~cloth white patient worn ~write ~colorful old1900 tiny
a pair of crutches / crutches | 3 | s4 metal ~wood long held patient ~travel ~gray ~old1000 old1900 ~outdoors
a hospital bed | 2 | s5 metal ~cloth sit wheels patient ~electric ~buttons white ~soft ~wheel4 ~pricey ~atwork ~giant
a stretcher | 2 | s4-5 cloth metal long sit patient emerg ~war ~white ~orange ~held ~flat ~wheels old1900 ~outdoors atwork
an X-ray machine / X-ray | 3 | s5-6 metal electric plugs ~photos science ~screen ~danger ~teeth ~old1900 pricey robot atwork ~giant
an MRI scanner / MRI machine | 2 | s5-6 metal plastic electric plugs ~photos science ~round noise pricey white ~scary modern ~sit ~screen robot atwork ~giant
a defibrillator / AED | 2 | s2-3 plastic electric battery emerg patient ~buttons ~screen ~danger ~red ~orange ~yellow ~green ~film ~tv ~noise ~held ~pricey atwork tiny
a pacemaker | 1 | s1 metal electric battery inbody patient ~round ~compute ~gray ~science tiny
a hearing aid | 2 | s0-1 plastic electric battery worn ~inbody patient ~aged ~doctoruse ~gadget ~onhead tiny
a scalpel | 2 | s1 metal blade point held danger shiny gray ~science tool ~inbody gold atwork tiny
a pill / medicine / tablet | 3 | s0 ~eat colorful ~white ~round patient inbody ~shop ~bath ~cheap ~doctoruse ~danger ~keyboard ~metal home ~office old1900 tiny
a first aid kit | 3 | s2-3 plastic ~metal holds opens red white emerg patient home ~bath ~school ~office ~campg ~doctoruse ~held ~atwork tiny
a surgical mask / face mask | 3 | s1 cloth ~paper worn onhead protect ~breathe white ~blue ~cheap ~modern ~shop ~patient ~soft atwork tiny
braces / dental braces | 3 | s0-1 metal worn teeth ~inbody ~kids shiny ~gray ~colorful pricey tiny
a dentist's drill / dental drill | 2 | s1-2 metal electric teeth noise scary held point ~inbody ~engine atwork tiny
an inhaler | 2 | s1 plastic held breathe patient ~inbody ~blue ~shop ~school ~cheap ~doctoruse ~sprays tiny
an iron lung | 1 | s5 metal electric breathe patient outofuse ~scary ~sit ~round ~long ~yellow pricey ~giant
a prosthetic leg / artificial leg | 1 | s3 metal ~plastic patient worn ~legs ~long ~sport ~robot ~pricey ~gray tiny
// scientific instruments
@ thing science
a microscope | 5 | s3 metal glass lens magnify lab school ~office ~electric ~light ~doctoruse ~black ~white ~gray old1900 ~pricey ~nature ~clear ~tool atwork tiny
a telescope | 5 | s3-4 metal glass lens magnify long space night ~legs ~school ~pricey old1900 ~held ~black ~white ~sea ~clear ~outdoors ~atwork ~tiny
a magnifying glass | 5 | s1-2 glass ~metal ~plastic lens magnify held round ~school ~crime ~read ~kids ~toy ~cheap ~gold ~black ~home old1900 ~office ~nature clear ~tool ~atwork tiny
a test tube | 3 | s1 glass clear long holds lab school ~cheap held old1900 ~office atwork round tiny
a beaker | 2 | s1-2 glass clear holds lab school ~round ~held old1900 ~office atwork measure -long ~kitchen tiny
a Bunsen burner | 2 | s2-3 metal hot lab school gasol ~light ~danger ~blue ~gray old1900 ~office atwork tiny
a scale / set of scales / balance | 3 | s2-3 metal ~plastic measure ~lab ~kitchen ~bath ~home ~shop ~gold ~electric ~battery ~screen old1000 ~crime ~flat ~atwork tiny
a barometer | 1 | s2-3 metal glass measure weather ~round ~gold ~brown old1900 ~outofuse ~home ~deco ~face ~clear ~needle ~atwork tiny
a weather vane | 2 | s3 metal wind weather measure ~farm ~gold ~black ~old1000 old1900 ~deco ~point ~moves ~science outdoors tiny
a weather balloon | 1 | s5-6 ~plastic ~cloth fly sky weather ~electric white round measure ~space ~moves outdoors atwork ~giant
a sundial | 2 | s2-3 stone ~metal measure round flat garden old1000 outofuse ~deco ~gold ~gray ~point ~school ~egypt ~greece ~it ~science outdoors tiny
a prism | 1 | s1-2 glass clear ~colorful ~light ~shiny ~point school ~held old1900 ~lab tiny
a Geiger counter | 1 | s2-3 metal plastic electric battery measure noise held ~danger ~yellow ~screen ~gadget ~lab atwork tiny
a seismograph | 1 | s3-4 metal electric ~paper measure ~nature ~write ~compute ~lab atwork ~tiny
a particle accelerator / atom smasher | 1 | s9 metal electric ~one round pricey ~de ~europe ~fr ~lab atwork giant
an abacus | 3 | s2-3 wood ~plastic ~metal compute ~measure ~held colorful ~round china asia ~japan ~russia old1000 ~outofuse school ~kids ~toy ~office ~money ~cheap ~brown ~science ~atwork tiny
an astrolabe | 1 | s2 metal ~gold round flat findway measure old1000 outofuse ~mideast ~sky ~sea ~held ~shiny ~outdoors ~atwork tiny
// more machines
@ thing robot
an elevator / lift | 4 | s6 metal electric engine hoist rope ~riders buttons opens ~travel ~office ~daily ~moves ~light ~noise old1900 ~glass ~shop pricey giant
an escalator / moving staircase | 3 | s6 metal electric engine moves ~riders ~travel ~shop ~office ~daily standon noise ~old1900 ~danger long ~hoist pricey giant
a conveyor belt | 1 | s5 metal ~cloth electric engine moves cargo ~shop ~long flat ~black atwork ~giant
a typewriter | 4 | s3-4 metal keyboard buttons write outofuse old1900 noise ~office ~black ~paper ~electric ~home ~robot ~atwork ~tiny
a foghorn | 2 | s3-5 metal noise alarm sea ~electric ~weather ~findway ~night old1900 ~gold ~red ~gray -robot outdoors ~atwork ~tiny
a siren / air raid siren | 3 | s2-4 metal electric noise alarm emerg ~war ~street ~red ~light ~scary ~night ~old1900 ~robot ~outdoors atwork ~tiny
a fire extinguisher | 4 | s2-3 metal red sprays emerg ~protect held ~trigger ~home ~office ~school ~kitchen ~old1900 -robot ~tool ~atwork tiny
a fire hose | 2 | s3-6 cloth ~plastic long sprays water ~wet emerg ~rope ~red ~yellow ~white held strong ~street -robot ~tool old1900 outdoors atwork ~tiny ~giant
a sprinkler / lawn sprinkler | 2 | s1-2 metal ~plastic sprays water garden summer ~wet ~green ~moves ~kids ~toy ~farm ~crops ~robot outdoors tiny
a pressure washer / power washer | 1 | s3 metal plastic electric ~gasol engine sprays clean water trigger noise ~held ~yellow ~garden ~tool outdoors ~atwork tiny
a shopping cart / trolley | 3 | s4 metal ~plastic wheels wheel4 holds shop muscle ~cargo ~gray ~red ~street ~daily -robot ~gold ~sit ~outdoors
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
