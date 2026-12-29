/* What the genie knows about people of history and public life: rulers, presidents, explorers, scientists, inventors,
 * writers, painters, composers of old, thinkers, reformers, founders of companies, soldiers, pilots, astronauts, outlaws of legend.
 * Only plain public facts of their work, time and country. "living" as of late 2026. */
(function () {
  const P = { id: 'people', qs: `
= When they lived
bc | Did {they} live more than two thousand years ago? | ancient antiquity bc old
middleages | Did {they} live in the Middle Ages, between the years 500 and 1500? | medieval knights century
c1500s | Did {they} live in the 1500s or the 1600s? | renaissance century
c1700s | Did {they} live in the 1700s? | 18th century colonial
fame1850 | {Was} famous before 1850? | century early 1800s
fame1950 | {Was} famous before 1950? | century early 1900s
= Rulers and leaders
politician | {Is} a politician? | politics government elected congress senator
uspresident | {Was} president of the United States? | american president white house
vicepres | {Was} vice president of the United States? | vice president
firstlady | {Was} a First Lady of the United States? | wife white house president
emperor | {Was} an emperor or an empress? | empire emperor empress tsar
thegreat | {Is} called "the Great"? | title name great
regnal | {Does} have a number after {its} name, like Henry the Eighth? | roman numeral king queen pope second third
conqueror | {Is} known for conquering other lands? | conquest empire invade
dictator | Did {they} rule as a dictator? | tyrant
ledindependence | Did {they} lead {its} country to independence? | independence freedom liberation nation
revolutionary | Did {they} lead a revolution or an uprising? | revolution rebel uprising revolt
communist | {Does} have to do with communism? | communist soviet marx red
courtjudge | {Was} a judge? | court justice law supreme
= Early America
foundfather | {Is} one of the Founding Fathers of the United States? | founding fathers 1776 constitution
declsigner | Did {they} sign the Declaration of Independence? | 1776 declaration signed
amrevolution | {Does} have to do with the American Revolution? | revolutionary war 1776 redcoats independence
confederate | {Was} on the side of the South in the Civil War? | confederacy south rebel
uscivilwar | {Does} have to do with the American Civil War? | civil war union confederate north south 1860s
wildwest | {Is} a figure of the Wild West or the American frontier? | cowboy frontier west pioneer
nativechief | {Was} a Native American chief or war leader? | chief tribe nation warrior
= Science and invention
inventor | {Is} known for inventing something? | invention invent build
discoverer | {Is} known for a great discovery in science? | discovery theory found
mathematician | {Is} known for mathematics? | math numbers geometry
electricity | {Does} have to do with electricity? | electric current power
computing | {Does} have to do with computers or the internet? | computer software internet tech
vehiclemaker | {Is} known for cars, trains, ships or planes? | car automobile engine motor
aviator | {Is} known for flying airplanes? | pilot plane flight aviation
medic | {Was} a doctor or a nurse? | medicine hospital doctor nurse
cure | {Is} known for a medicine or a vaccine? | vaccine cure disease germs
= Writers and artists
novelist | {Is} known for novels? | novel novelist fiction
poet | {Is} known for poems? | poetry poem poet verse
playwright | Did {they} write plays for the theater? | playwright theater drama stage
kidsauthor | {Is} known for children's books? | children kids picture books
scifiwriter | Did {they} write science fiction or fantasy? | sci-fi fantasy future magic
horrorwriter | {Is} known for scary stories? | horror spooky ghost
cartoonist | {Is} known for drawing cartoons or comics? | cartoon comic drawing animation
sculptor | {Is} known for sculptures or statues? | sculptor statue marble
architect | Did {they} design famous buildings or towers? | architect building engineer
impressionist | {Is} an Impressionist painter? | impressionism
ballet | {Does} have to do with ballet? | ballet dancers
oldcomposer | Did {they} write classical music? | composer symphony classical
operas | Did {they} write operas? | opera
pianist | {Is} known for playing the piano? | piano pianist keyboard
= Faith and thought
founderfaith | Did {they} found a religion or a church? | religion founder
saint | {Is} a saint? | saint holy church
pope | {Was} a pope? | pope vatican catholic
= Business
richest | {Was} one of the richest people of {its} time? | rich wealthy billionaire fortune
stores | {Is} known for stores or selling things? | shop store retail sell
namedbrand | Is a famous brand or company named after {it}? | brand company name logo
= Causes
civilrights | {Is} known for fighting for equal rights? | civil rights equality justice protest
suffrage | Did {they} fight for women's right to vote? | suffrage women vote
abolition | {Is} known for fighting slavery? | slavery abolition freedom
nonviolence | {Is} known for peace and nonviolence? | peace nonviolent
famousspeech | {Is} known for a famous speech? | speech words quote
= Journeys
reachedamerica | {Is} known for reaching America from across the sea? | discover new world voyage
circumnav | Did {they} sail around the world? | circumnavigation voyage
bankrobber | {Is} known for robbing banks or trains? | robber heist
horseback | {Is} known for riding a horse? | horse rider cavalry
walkedmoon | {Has} walked on the Moon? | moon apollo landing
firstmoon | {Was} the first person to walk on the Moon? | moon apollo first step
= Wars
diedbattle | Did {they} die in battle? | killed fight war death
worldwar1 | {Does} have to do with World War I? | first world war great war
worldwar2 | {Does} have to do with World War II? | second world war
coldwar | {Does} have to do with the Cold War? | soviet nuclear
= US presidents
democrat | {Was} a Democrat? | party politics democratic
republican | {Was} a Republican? | party politics gop
twoterms | {Was} president for eight years or more? | two terms
diedinoffice | Did {they} die while in office? | death office
succeeded | Did {they} become president because the president before {it} died or left? | took over vice
nonconsec | {Was} president twice, with a break in between? | terms comeback
presfamily | Was {its} father, son or grandfather president too? | family dynasty
texas | Do you link {it} with Texas? | texan alamo
= The first name
fngeorge | Is {its} first name George? | name george
fnjohn | Is {its} first name John? | name john
fnjames | Is {its} first name James or Jimmy? | name james
fnwilliam | Is {its} first name William or Bill? | name william
fncharles | Is {its} first name Charles? | name charles
= Places in America
usny | Do you link {it} with New York? | new york city manhattan brooklyn
uscalif | Do you link {it} with California? | california los angeles hollywood san francisco
usboston | Do you link {it} with Boston or Massachusetts? | boston massachusetts new england
= Money and memorials
usbill | Is {its} face on a US paper bill? | money dollar bill
uscoin | Is {its} face on a US coin? | penny nickel dime quarter coin money
onbanknote | Is {its} face on the money of a country other than the US? | pound note bill
rushmore | Is {its} face on Mount Rushmore? | monument mountain faces
dcmemorial | Is there a famous memorial to {it} in Washington, D.C.? | monument memorial statue
namedplace | Is a big city, state or country named after {it}? | named city state
unitname | Is a unit of measurement named after {it}? | unit volt watt degree
holidayname | Is a holiday named after {it}? | day holiday celebrate
nobel | {Has} won a Nobel Prize? | prize award
= Looks
photo | Are there photographs of {it}? | photo picture camera
powdered | {Is} pictured with a powdered wig or powdered white hair? | wig white 1700s
twopeople | {Is} a pair of people, not just one? | brothers duo pair two
= Famous single things
monalisa | Did {they} paint the Mona Lisa? | painting
ninjaturtle | Does a Ninja Turtle have {its} name? | teenage mutant ninja turtles
starrynight | Did {they} paint The Starry Night? | painting sunflowers
romeo | Did {they} write Romeo and Juliet? | hamlet play
lightbulb | Did {they} invent the light bulb? | lamp electric
invphone | Did {they} invent the telephone? | phone call
firstplane | Did {they} build the first airplane? | plane flight kitty hawk
relativity | {Is} known for E=mc²? | relativity formula
gravity | {Is} known for discovering gravity? | apple
evolution | {Is} known for the theory of evolution? | species natural selection
mickeymaker | Did {they} create Mickey Mouse? | cartoon disney
`, ents: `
// Presidents of the United States
@ person man -nature us uspresident president politician
George Washington | 5 | soldier war amrevolution foundfather ledindependence twoterms usbill uscoin rushmore dcmemorial namedplace powdered ~aged ~hat ~horseback fngeorge liked ~revolutionary holidayname ~politician era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
John Adams | 3 | amrevolution foundfather declsigner vicepres presfamily fnjohn ~powdered ~bald ~aged usboston era2 ~era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Thomas Jefferson | 5 | amrevolution foundfather declsigner vicepres ~democrat twoterms usbill uscoin rushmore dcmemorial ~namedplace ~writer ~powdered clever liked era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
James Madison | 3 | foundfather ~amrevolution ~democrat twoterms ~war namedplace fnjames ~powdered era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
James Monroe | 2 | ~foundfather ~amrevolution ~democrat twoterms fnjames ~powdered ~namedplace era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
John Quincy Adams | 2 | presfamily fnjohn bald ~aged usboston photo era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
Andrew Jackson | 3 | soldier war democrat twoterms usbill namedplace aged photo ~era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
Martin Van Buren | 1 | vicepres democrat ~beard bald usny photo ~era2 era3 -old1000 -old1900 -modern fame1850 fame1950
William Henry Harrison | 2 | soldier war diedinoffice ~presfamily fnwilliam ~aged ~photo ~era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
John Tyler | 1 | vicepres ~texas fnjohn succeeded photo era3 -old1000 -old1900 -modern fame1850 fame1950
James K. Polk / James Polk | 2 | democrat ~texas ~war fnjames photo era3 -old1000 -old1900 -modern fame1850 fame1950
Zachary Taylor | 2 | soldier war diedinoffice ~texas ~aged ~politician photo ~era2 era3 -old1000 -old1900 -modern fame1850 fame1950
Millard Fillmore | 2 | vicepres succeeded ~usny photo era3 -old1000 -old1900 -modern ~fame1850 fame1950
Franklin Pierce | 1 | democrat darkhair photo era3 -old1000 -old1900 -modern ~fame1850 fame1950
James Buchanan | 1 | democrat fnjames ~aged photo era3 -old1000 -old1900 -modern fame1950
Abraham Lincoln / Abe Lincoln / Honest Abe | 5 | republican uscivilwar war abolition ~civilrights violent diedinoffice beard hat darkhair usbill uscoin rushmore dcmemorial namedplace famousspeech liked ~namedbrand ~holidayname photo era3 -old1000 -old1900 -modern fame1950
Andrew Johnson | 2 | vicepres ~democrat succeeded uscivilwar photo era3 -old1000 -old1900 -modern fame1950
Ulysses S. Grant | 4 | soldier war uscivilwar republican twoterms beard ~hat usbill ~politician photo era3 -old1000 -old1900 -modern fame1950
Rutherford B. Hayes | 1 | republican beard ~uscivilwar ~aged photo era3 -old1000 -old1900 -modern fame1950
James A. Garfield / James Garfield | 2 | republican beard violent diedinoffice ~uscivilwar fnjames photo era3 -old1000 -old1900 -modern fame1950
Chester A. Arthur / Chester Arthur | 1 | vicepres republican beard succeeded ~usny photo era3 -old1000 -old1900 -modern fame1950
Grover Cleveland | 2 | democrat nonconsec twoterms beard usny photo era3 ~era4 -old1000 old1900 -modern fame1950
Benjamin Harrison | 1 | republican beard presfamily ~uscivilwar photo era3 -old1000 old1900 -modern fame1950
William McKinley | 2 | republican violent diedinoffice ~uscivilwar fnwilliam photo era3 -old1000 old1900 -modern fame1950
Theodore Roosevelt / Teddy Roosevelt | 4 | republican vicepres nobel rushmore ~soldier ~war ~nature beard glasses ~hat ~horseback ~sport ~strong liked succeeded usny photo era3 era4 -old1000 old1900 -modern fame1950
William Howard Taft | 3 | republican courtjudge beard fnwilliam photo ~era3 era4 -old1000 old1900 -modern fame1950
Woodrow Wilson | 3 | democrat twoterms nobel worldwar1 war glasses ~aged photo ~era3 era4 -old1000 old1900 -modern fame1950
Warren G. Harding / Warren Harding | 1 | republican diedinoffice photo ~era3 era4 -old1000 old1900 -modern fame1950
Calvin Coolidge | 2 | republican vicepres succeeded photo ~era3 era4 -old1000 old1900 -modern fame1950
Herbert Hoover | 2 | republican ~money photo ~era3 era4 -old1000 old1900 -modern fame1950
Franklin D. Roosevelt / FDR / Franklin Roosevelt | 4 | democrat twoterms diedinoffice worldwar2 war ~famousspeech glasses uscoin dcmemorial liked usny photo ~era3 era4 -old1000 old1900 -modern fame1950
Harry S. Truman / Harry Truman | 3 | democrat vicepres ~twoterms worldwar2 war ~coldwar glasses succeeded photo ~era3 era4 -old1000 old1900 -modern fame1950
Dwight D. Eisenhower / Ike / Dwight Eisenhower | 4 | republican twoterms soldier war worldwar2 ~coldwar ~texas bald ~uscoin dcmemorial ~politician photo ~era3 era4 -old1000 old1900 -modern fame1950
John F. Kennedy / JFK / John Kennedy | 5 | democrat violent diedinoffice coldwar famousspeech ~space ~worldwar2 ~soldier uscoin fnjohn liked usboston darkhair photo era4 -old1000 -old1900 -modern
Lyndon B. Johnson / LBJ / Lyndon Johnson | 3 | democrat vicepres texas ~civilrights succeeded ~darkhair photo era4 -old1000 -old1900 -modern
Richard Nixon | 4 | republican vicepres coldwar uscalif darkhair photo era4 -old1000 -old1900 -modern ~fame1950
Gerald Ford | 3 | republican vicepres ~bald succeeded photo era4 -old1000 -old1900 -modern
Jimmy Carter | 4 | democrat nobel ~farm fnjames ~liked aged photo era4 -old1000 -old1900 -modern
Ronald Reagan | 4 | republican twoterms coldwar actor ~famousspeech ~aged ~liked uscalif darkhair photo era4 -old1000 -old1900 -modern fame1950
George H. W. Bush / George Bush Senior | 3 | republican vicepres presfamily ~texas ~soldier ~worldwar2 fngeorge ~aged photo era4 -old1000 -old1900 -modern
Bill Clinton | 4 | democrat twoterms ~plays ~aged fnwilliam ~liked photo era4 -old1000 -old1900 -modern living
George W. Bush | 4 | republican twoterms presfamily texas ~war fngeorge ~liked photo ~era4 ~era5 -old1000 -old1900 -modern living
Barack Obama | 5 | democrat twoterms nobel famousspeech ~liked darkhair photo era5 -old1000 -old1900 -modern living
Donald Trump | 5 | republican nonconsec ~twoterms business host tv ~money ~richest ~aged ~liked usny blond photo era4 -old1000 -old1900 -modern living
Joe Biden | 4 | democrat vicepres aged ~liked photo era4 -old1000 -old1900 -modern ?living
// Other well-known figures of American government
@ person -nature us
Kamala Harris | 3 | woman vicepres democrat darkhair ~liked politician uscalif photo era5 -old1000 -old1900 -modern living
Al Gore | 3 | man vicepres democrat nobel ~nature politician photo era4 -old1000 -old1900 -modern living
Hillary Clinton | 3 | woman firstlady democrat blond ~liked politician usny photo era4 -old1000 -old1900 -modern living
Bernie Sanders | 3 | man ~democrat glasses ~bald aged ~liked politician ~usny photo era5 -old1000 -old1900 -modern ?living
Nancy Pelosi | 3 | woman democrat politician uscalif ~aged photo era5 -old1000 -old1900 -modern ?living
Eleanor Roosevelt | 3 | woman firstlady democrat civilrights ~writer liked ~politician usny photo ~era3 era4 -old1000 old1900 -modern fame1950
Michelle Obama | 3 | woman firstlady ~democrat ~writer darkhair liked photo era5 -old1000 -old1900 -modern living
Jacqueline Kennedy / Jackie Kennedy / Jackie O | 3 | woman firstlady fashion darkhair ~hat liked ~usny photo era4 -old1000 -old1900 -modern
Martha Washington | 3 | woman firstlady ~amrevolution hat ~aged era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Melania Trump | 2 | woman firstlady ~fashion darkhair ~europe ~usny photo era5 -old1000 -old1900 -modern living
Ruth Bader Ginsburg / RBG | 3 | woman courtjudge civilrights glasses aged ~liked ~usny photo era4 -old1000 -old1900 -modern
Thurgood Marshall | 2 | man courtjudge civilrights ~beard ~aged photo era4 -old1000 -old1900 -modern
Sam Houston | 1 | man texas leader president soldier war namedplace ledindependence ~wildwest politician photo era3 -old1000 -old1900 -modern fame1850 fame1950
// The founding of the United States
@ person -nature us amrevolution
Benjamin Franklin / Ben Franklin | 5 | man foundfather declsigner inventor scientist electricity ~writer ~business glasses bald aged usbill ~uscoin ~money clever liked ~politician ~usboston era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Alexander Hamilton | 4 | man foundfather soldier war money usbill powdered ~liked politician usny era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Paul Revere | 4 | man horseback ~hat usboston era2 ~era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
John Hancock | 3 | man foundfather declsigner ~powdered fnjohn politician usboston era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Samuel Adams / Sam Adams | 2 | man foundfather declsigner namedbrand politician usboston era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Patrick Henry | 3 | man foundfather famousspeech ~powdered politician era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
the Marquis de Lafayette / Lafayette | 2 | man fr soldier war ~powdered ~namedplace ~politician era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Betsy Ross | 4 | woman ~hat era2 ~era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
@ person man -nature us
Jefferson Davis | 2 | leader president uscivilwar war confederate politician beard photo era3 -old1000 -old1900 -modern fame1950
// Fighters for freedom and equal rights in America
@ person -nature us
Martin Luther King Jr. / MLK / Martin Luther King | 5 | man civilrights nonviolence famousspeech nobel ~leader ~faith beard ~darkhair violent dcmemorial liked holidayname photo era4 -old1000 -old1900 -modern
Rosa Parks | 4 | woman civilrights glasses ~aged liked photo era4 -old1000 -old1900 -modern
Harriet Tubman | 4 | woman abolition ~civilrights ~uscivilwar ~soldier ~hat ~aged liked photo era3 ~era4 -old1000 old1900 -modern ~fame1850 fame1950
Frederick Douglass | 3 | man abolition civilrights writer famousspeech beard ~aged liked ~uscivilwar photo era3 -old1000 -old1900 -modern fame1850 fame1950
Sojourner Truth | 3 | woman abolition civilrights ~suffrage famousspeech hat ~glasses aged photo era3 -old1000 -old1900 -modern fame1850 fame1950
Susan B. Anthony | 3 | woman suffrage civilrights ~abolition uscoin ~usny aged photo era3 ~era4 -old1000 old1900 -modern ~fame1850 fame1950
Elizabeth Cady Stanton | 1 | woman suffrage civilrights ~abolition ~usny aged photo era3 -old1000 old1900 -modern ~fame1850 fame1950
Harriet Beecher Stowe | 2 | woman abolition writer novelist ~uscivilwar photo era3 -old1000 -old1900 -modern ~fame1850 fame1950
Malcolm X | 3 | man civilrights famousspeech ~faith glasses ~beard violent usny photo era4 -old1000 -old1900 -modern
Cesar Chavez | 3 | man civilrights nonviolence farm darkhair ~holidayname uscalif photo era4 -old1000 -old1900 -modern
Booker T. Washington | 3 | man civilrights school ~writer photo era3 era4 -old1000 old1900 -modern fame1950
W. E. B. Du Bois | 2 | man civilrights writer beard photo ~era3 era4 -old1000 old1900 -modern fame1950
Helen Keller | 4 | woman writer ~civilrights ~school liked photo ~era3 era4 -old1000 old1900 -modern fame1950
Clara Barton | 3 | woman medic health uscivilwar ~war photo era3 ~era4 -old1000 old1900 -modern fame1950
Johnny Appleseed / John Chapman | 3 | man nature wildwest ~farm ~garden ~food fnjohn liked -photo hat ~beard ~era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
// The Wild West and the frontier
@ person -nature us wildwest
Daniel Boone | 3 | man explorer forest ~nature ~soldier hat era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Davy Crockett | 4 | man texas soldier war hat forest ~disney ~tv diedbattle ~era2 era3 -old1000 -old1900 -modern fame1850 fame1950
Lewis and Clark / Meriwether Lewis / William Clark | 3 | man twopeople explorer ~nature ~mountain ~soldier ~era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
Sacagawea | 4 | woman explorer ~child uscoin ~nature liked darkhair ~era2 era3 -old1000 -old1900 -modern fame1850 fame1950
Sitting Bull | 3 | man nativechief leader ~soldier war ~hat ~aged ~violent photo era3 -old1000 -old1900 -modern fame1950
Crazy Horse | 3 | man nativechief leader soldier war horseback ~violent photo era3 -old1000 -old1900 -modern fame1950
Geronimo | 3 | man nativechief soldier war ~leader ~hat aged photo era3 ~era4 -old1000 old1900 -modern fame1950
Tecumseh | 2 | man nativechief leader soldier war -wildwest diedbattle ~era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Buffalo Bill | 3 | man horseback hat beard ~soldier ~actor ~aged photo era3 era4 -old1000 old1900 -modern fame1950
Annie Oakley | 3 | woman hat ~athlete ~sport photo era3 era4 -old1000 old1900 -modern fame1950
Calamity Jane | 2 | woman hat ~horseback photo era3 ~era4 -old1000 old1900 -modern fame1950
Wild Bill Hickok | 3 | man ~crime ~violent hat beard ~danger photo era3 -old1000 -old1900 -modern fame1950
Wyatt Earp | 3 | man crime ~detective hat beard photo era3 era4 -old1000 old1900 -modern fame1950
Billy the Kid | 4 | man outlaw ~child hat ~danger photo era3 -old1000 -old1900 -modern fame1950
Jesse James | 3 | man outlaw ~hat ~violent ~danger ~horseback bankrobber ~beard photo era3 -old1000 -old1900 -modern fame1950
Butch Cassidy | 3 | man outlaw hat ~latin bankrobber photo era3 ~era4 -old1000 old1900 -modern fame1950
@ person -nature aus
Ned Kelly | 2 | man outlaw beard hat ~costume violent bankrobber photo era3 -old1000 -old1900 -modern fame1950
// Pirates
@ person -nature pirate outlaw sea ~danger
Blackbeard | 4 | man uk ~us beard hat scary darkhair era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Captain Kidd / William Kidd | 3 | man uk ~us violent fnwilliam hat era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Captain Henry Morgan / Henry Morgan | 1 | man uk latin namedbrand hat ~beard era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
// Founders of companies and people of business
@ person -nature business
Henry Ford | 4 | man us vehiclemaker ~inventor namedbrand richest ~money photo ~era3 era4 -old1000 old1900 -modern fame1950
John D. Rockefeller | 3 | man us money richest aged fnjohn usny photo era3 era4 -old1000 old1900 -modern fame1950
Andrew Carnegie | 3 | man us ~uk money richest beard aged ~school ~usny photo era3 era4 -old1000 old1900 -modern fame1950
J. P. Morgan | 3 | man us money richest beard ~fnjohn usny photo era3 ~era4 -old1000 old1900 -modern fame1950
Cornelius Vanderbilt | 2 | man us money richest ~vehiclemaker ~sea ~beard aged usny photo era3 -old1000 -old1900 -modern fame1850 fame1950
Walt Disney | 5 | man us director film disney mickeymaker cartoonist ~comic namedbrand beard ~kids liked uscalif photo era4 -old1000 -old1900 -modern fame1950
Steve Jobs | 5 | man us computing ~inventor ~richest glasses ~beard ~liked uscalif photo era4 -old1000 -old1900 -modern
Steve Wozniak | 3 | man us computing inventor beard ~liked uscalif photo era4 -old1000 -old1900 -modern living
Bill Gates | 5 | man us computing richest glasses fnwilliam ~liked ~money photo era4 -old1000 -old1900 -modern living
Mark Zuckerberg | 4 | man us computing richest ~money ~usboston uscalif ~darkhair photo era5 -old1000 -old1900 modern living
Jeff Bezos | 4 | man us stores ~computing richest bald ~astronaut ~space ~money photo ~era4 ~era5 -old1000 -old1900 -modern living
Elon Musk | 5 | man us ~africa ~canada vehiclemaker space ~computing richest ~liked ~inventor ~electricity ~money ~uscalif photo era5 -old1000 -old1900 -modern living
Warren Buffett | 3 | man us money richest glasses aged photo era4 -old1000 -old1900 -modern ?living
Sam Walton | 2 | man us stores ~namedbrand ~richest ~money ~hat photo era4 -old1000 -old1900 -modern
Ray Kroc | 3 | man us food photo era4 -old1000 -old1900 -modern
Colonel Sanders | 4 | man us food beard glasses aged liked photo ~era3 era4 -old1000 old1900 -modern ~fame1950
Milton Hershey | 3 | man us food namedbrand beard photo ~era3 era4 -old1000 old1900 -modern fame1950
W. K. Kellogg / Will Keith Kellogg | 2 | man us food namedbrand ~beard ~fnwilliam photo ~era3 era4 -old1000 old1900 -modern fame1950
Levi Strauss | 2 | man us ~de fashion namedbrand beard uscalif photo era3 -old1000 old1900 -modern ~fame1850 fame1950
Enzo Ferrari | 3 | man it vehiclemaker namedbrand ~sport glasses aged photo era4 -old1000 old1900 -modern fame1950
Soichiro Honda | 1 | man japan vehiclemaker namedbrand photo era4 -old1000 -old1900 -modern ~fame1950
Karl Benz | 2 | man de inventor vehiclemaker namedbrand -business beard photo era3 era4 -old1000 old1900 -modern fame1950
Jack Ma | 2 | man china stores ~computing richest ~money darkhair photo era5 -old1000 -old1900 -modern living
Richard Branson | 3 | man uk ~vehiclemaker ~aviator ~astronaut ~space beard ~blond photo era4 -old1000 -old1900 -modern living
Howard Hughes | 2 | man us aviator director film richest ~inventor ~vehiclemaker ~money uscalif ~beard photo era4 -old1000 -old1900 -modern fame1950
P. T. Barnum | 3 | man us ~funny ~party ~usny photo era3 -old1000 -old1900 -modern fame1850 fame1950
Coco Chanel | 3 | woman fr fashion namedbrand darkhair photo ~era3 era4 -old1000 old1900 -modern fame1950
// Scientists and inventors
@ person -nature scientist clever
Albert Einstein | 5 | man de us discoverer relativity nobel ~mathematician beard aged liked photo ~era3 era4 -old1000 old1900 -modern fame1950
Isaac Newton | 5 | man uk discoverer gravity mathematician unitname ~space ~inventor powdered ~onbanknote era2 -old1000 -old1900 -modern c1500s ~c1700s fame1850 fame1950
Galileo Galilei / Galileo | 5 | man it discoverer space ~inventor ~mathematician beard aged era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Charles Darwin | 5 | man uk discoverer evolution nature ~explorer ~sea beard ~bald aged ~onbanknote fncharles liked photo era3 -old1000 -old1900 -modern fame1950
Marie Curie | 5 | woman fr russia discoverer nobel ~health ~unitname liked ~onbanknote photo era3 era4 -old1000 old1900 -modern fame1950
Nikola Tesla | 4 | man us ~russia inventor electricity namedbrand unitname beard darkhair liked ~usny photo era3 era4 -old1000 old1900 -modern fame1950
Thomas Edison | 5 | man us inventor electricity lightbulb ~business ~music ~film ~namedbrand liked aged photo era3 era4 -old1000 old1900 -modern fame1950
Alexander Graham Bell | 4 | man us ~uk ~canada inventor invphone beard aged ~electricity ~usboston photo era3 era4 -old1000 old1900 -modern fame1950
the Wright brothers / Orville Wright / Wilbur Wright | 4 | man us twopeople inventor aviator firstplane vehiclemaker ~bald ~beard photo ~era3 era4 -old1000 old1900 -modern fame1950
Stephen Hawking | 4 | man uk discoverer space glasses ~tv photo era4 -old1000 -old1900 -modern
Nicolaus Copernicus | 3 | man russia discoverer space ~mathematician ~faith ~onbanknote era2 -old1000 -old1900 -modern ~middleages c1500s fame1850 fame1950
Johannes Kepler | 2 | man de discoverer space mathematician beard era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Archimedes | 3 | man greece ~it mathematician inventor discoverer ~water beard aged era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Pythagoras | 3 | man greece mathematician thinker ~scientist beard ~aged era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Euclid | 1 | man greece ~egypt mathematician ~scientist beard era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Hippocrates | 2 | man greece medic health ~scientist beard aged era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Louis Pasteur | 3 | man fr discoverer cure health ~food beard photo era3 -old1000 -old1900 -modern fame1950
Alexander Fleming | 3 | man uk discoverer cure medic health nobel photo ~era3 era4 -old1000 old1900 -modern fame1950
Edward Jenner | 2 | man uk cure medic health ~powdered era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Jonas Salk | 3 | man us cure medic health photo era4 -old1000 -old1900 -modern
Gregor Mendel | 2 | man de discoverer nature garden faith glasses photo era3 -old1000 -old1900 -modern fame1950
Michael Faraday | 2 | man uk electricity discoverer inventor ~unitname ~onbanknote photo era3 -old1000 -old1900 -modern fame1850 fame1950
James Watt | 2 | man uk inventor unitname ~vehiclemaker fnjames era2 ~era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Alessandro Volta | 1 | man it inventor electricity unitname ~powdered ~era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Anders Celsius | 1 | man nordic unitname ~inventor ~powdered era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Daniel Fahrenheit | 1 | man de nl inventor unitname powdered era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Dmitri Mendeleev | 1 | man russia discoverer beard aged photo era3 ~era4 -old1000 old1900 -modern fame1950
Alfred Nobel | 3 | man nordic inventor ~war ~business beard photo era3 -old1000 -old1900 -modern fame1950
Ivan Pavlov | 2 | man russia discoverer nobel ~medic beard aged photo ~era3 era4 -old1000 old1900 -modern fame1950
Guglielmo Marconi | 1 | man it inventor nobel ~electricity photo ~era3 era4 -old1000 old1900 -modern fame1950
Samuel Morse | 3 | man us inventor ~electricity ~painter beard photo era3 -old1000 -old1900 -modern fame1850 fame1950
Johannes Gutenberg | 3 | man de inventor ~read ~book beard ~clever era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Eli Whitney | 2 | man us inventor farm era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
George Washington Carver | 3 | man us inventor farm food nature fngeorge liked aged ~beard photo era3 era4 -old1000 old1900 -modern fame1950
J. Robert Oppenheimer / Robert Oppenheimer | 3 | man us worldwar2 war hat ~film photo era4 -old1000 -old1900 -modern fame1950
Alan Turing | 3 | man uk mathematician computing worldwar2 onbanknote ~film darkhair photo era4 -old1000 -old1900 -modern fame1950
Ada Lovelace | 3 | woman uk mathematician computing darkhair photo era3 -old1000 -old1900 -modern fame1850 fame1950
Tim Berners-Lee | 2 | man uk inventor computing photo era4 -old1000 -old1900 -modern living
Grace Hopper | 1 | woman us computing ~inventor ~glasses aged ~war ~soldier photo era4 -old1000 -old1900 -modern ~fame1950
Katherine Johnson | 2 | woman us mathematician space glasses aged ~film photo era4 -old1000 -old1900 -modern
Carl Sagan | 3 | man us space tv ~writer photo era4 -old1000 -old1900 -modern
Neil deGrasse Tyson | 3 | man us space tv beard photo era5 -old1000 -old1900 -modern living
Edwin Hubble | 2 | man us discoverer space photo ~era3 era4 -old1000 old1900 -modern fame1950
Jane Goodall | 3 | woman uk africa nature discoverer tropic aged liked ~blond photo era4 -old1000 -old1900 -modern
Sigmund Freud | 3 | man de medic health ~thinker discoverer beard aged ~glasses photo ~era3 era4 -old1000 old1900 -modern fame1950
Florence Nightingale | 4 | woman uk medic health ~war -scientist -clever ~hat ~onbanknote liked darkhair photo era3 ~era4 -old1000 old1900 -modern fame1950
Louis Braille | 3 | man fr inventor school read -scientist photo era3 -old1000 -old1900 -modern fame1850 fame1950
James Naismith | 2 | man canada us inventor sport -scientist -clever beard fnjames ~usboston photo era3 era4 -old1000 old1900 -modern fame1950
John Muir | 2 | man us ~uk nature mountain ~explorer ~writer -scientist -clever beard aged fnjohn uscalif photo era3 era4 -old1000 old1900 -modern fame1950
// Explorers
@ person man -nature explorer
Christopher Columbus | 5 | it es ~us latin reachedamerica sea namedplace holidayname era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Ferdinand Magellan | 4 | es circumnav sea ~asia ~latin beard diedbattle era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Marco Polo | 4 | it china asia beard ~hat era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Vasco da Gama | 2 | es india africa sea beard era2 -old1000 -old1900 -modern middleages c1500s fame1850 fame1950
Amerigo Vespucci | 3 | it ~es latin ~reachedamerica sea namedplace era2 -old1000 -old1900 -modern middleages ~c1500s fame1850 fame1950
Leif Erikson | 3 | nordic reachedamerica sea beard ~hat ~soldier ~era1 era2 old1000 -old1900 -modern middleages fame1850 fame1950
Hernán Cortés | 3 | es mexico conqueror soldier war beard era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Francisco Pizarro | 2 | es latin conqueror soldier war beard violent era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Juan Ponce de León / Ponce de León | 2 | es us latin ~reachedamerica beard era2 -old1000 -old1900 -modern ~middleages c1500s fame1850 fame1950
Henry Hudson | 2 | uk ~nl us ~canada sea beard usny era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
James Cook / Captain Cook | 3 | uk aus sea circumnav ~soldier ~powdered fnjames ~namedplace ~diedbattle era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Sir Francis Drake / Francis Drake | 3 | uk sea circumnav ~pirate ~soldier ~war beard era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Sir Walter Raleigh / Walter Raleigh | 1 | uk ~us ~sea violent namedplace beard ~hat era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Roald Amundsen | 2 | nordic snow beard photo ~era3 era4 -old1000 old1900 -modern fame1950
Ernest Shackleton | 2 | uk ~ie snow sea photo ~era3 era4 -old1000 old1900 -modern fame1950
Sir Edmund Hillary / Edmund Hillary | 3 | aus mountain snow ~athlete ~onbanknote photo era4 -old1000 -old1900 -modern ~fame1950
Tenzing Norgay | 1 | asia ~india mountain snow darkhair ~hat photo era4 -old1000 -old1900 -modern ~fame1950
David Livingstone | 2 | uk africa tropic medic ~faith beard hat photo era3 -old1000 -old1900 -modern ~fame1850 fame1950
Jacques Cousteau | 3 | fr sea water nature tv inventor ~scientist hat ~aged photo era4 -old1000 -old1900 -modern ~fame1950
// Astronauts and pilots
@ person -nature
Neil Armstrong | 5 | man us astronaut walkedmoon firstmoon ~costume liked ~aviator hat photo era4 -old1000 -old1900 -modern
Buzz Aldrin | 3 | man us astronaut walkedmoon ~soldier ~costume ~aviator hat photo era4 -old1000 -old1900 -modern ?living
Alan Shepard | 2 | man us astronaut walkedmoon ~soldier ~sport ~aviator ~hat photo era4 -old1000 -old1900 -modern
John Glenn | 3 | man us astronaut ~soldier ~bald fnjohn ~aviator ~hat photo era4 -old1000 -old1900 -modern
Sally Ride | 3 | woman us astronaut ~scientist uscalif darkhair ~hat photo era4 -old1000 -old1900 -modern
Mae Jemison | 1 | woman us astronaut medic ~scientist darkhair photo era4 -old1000 -old1900 -modern living
Yuri Gagarin | 3 | man russia astronaut hat ~costume liked ~aviator -war ~soldier ~coldwar photo era4 -old1000 -old1900 -modern
Valentina Tereshkova | 1 | woman russia astronaut photo era4 -old1000 -old1900 -modern ?living
Chris Hadfield | 1 | man canada astronaut plays beard ~aviator photo era5 -old1000 -old1900 -modern living
Amelia Earhart | 4 | woman us aviator ~blond liked hat photo era4 -old1000 old1900 -modern fame1950
Charles Lindbergh | 3 | man us aviator fncharles ~blond ~hat photo era4 -old1000 -old1900 -modern fame1950
Chuck Yeager | 2 | man us aviator soldier fncharles ~worldwar2 photo era4 -old1000 -old1900 -modern fame1950
the Red Baron / Manfred von Richthofen | 3 | man de aviator soldier war worldwar1 ~comic diedbattle hat photo ~era3 era4 -old1000 old1900 -modern fame1950
Antoine de Saint-Exupéry | 2 | man fr aviator writer ~kidsauthor ~novelist photo era4 -old1000 old1900 -modern fame1950
// Writers
@ person -nature writer
William Shakespeare | 5 | man uk playwright poet romeo ~love beard ~bald ~onbanknote ~clever fnwilliam liked era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Mark Twain | 4 | man us novelist ~kidsauthor ~funny beard aged liked photo era3 ~era4 -old1000 old1900 -modern fame1950
Charles Dickens | 4 | man uk novelist ~christmas beard ~onbanknote fncharles photo era3 -old1000 -old1900 -modern fame1850 fame1950
Jane Austen | 4 | woman uk novelist ~love ~hat onbanknote liked ~era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
Edgar Allan Poe | 4 | man us poet horrorwriter ~scary ~halloween beard darkhair photo era3 -old1000 -old1900 -modern fame1850 fame1950
Ernest Hemingway | 3 | man us novelist nobel ~sea ~war beard ~aged ~worldwar1 photo era4 -old1000 old1900 -modern fame1950
J. R. R. Tolkien / Tolkien | 4 | man uk novelist scifiwriter ~magic ~film ~aged liked photo ~era3 era4 -old1000 old1900 -modern fame1950
J. K. Rowling | 4 | woman uk novelist scifiwriter kidsauthor ~magic ~film ~richest ~blond photo ~era4 ~era5 -old1000 -old1900 -modern living
Dr. Seuss / Theodor Geisel | 5 | man us kidsauthor ~poet ~cartoonist ~funny ~kids ~beard liked ~usboston photo era4 -old1000 -old1900 -modern fame1950
Roald Dahl | 4 | man uk kidsauthor ~novelist ~funny ~aviator ~film liked photo era4 -old1000 -old1900 -modern fame1950
C. S. Lewis | 3 | man uk ~ie novelist scifiwriter kidsauthor ~faith ~magic photo era4 -old1000 old1900 -modern ~fame1950
Lewis Carroll | 3 | man uk kidsauthor scifiwriter ~mathematician photo era3 -old1000 -old1900 -modern fame1950
Agatha Christie | 3 | woman uk novelist crime aged photo ~era3 era4 -old1000 old1900 -modern fame1950
Arthur Conan Doyle | 3 | man uk novelist crime ~medic beard photo era3 era4 -old1000 old1900 -modern fame1950
Stephen King | 4 | man us novelist horrorwriter scary ~halloween ~film glasses photo era4 -old1000 -old1900 -modern living
George Orwell | 3 | man uk novelist ~scifiwriter beard fngeorge photo era4 -old1000 -old1900 -modern fame1950
F. Scott Fitzgerald | 3 | man us novelist ~party ~usny photo era4 -old1000 old1900 -modern fame1950
Emily Dickinson | 3 | woman us poet darkhair usboston photo era3 -old1000 -old1900 -modern fame1950
Robert Frost | 3 | man us poet ~nature ~snow aged photo ~era3 era4 -old1000 old1900 -modern fame1950
Walt Whitman | 3 | man us poet beard aged hat photo era3 -old1000 -old1900 -modern fame1950
Maya Angelou | 3 | woman us poet ~civilrights ~aged liked photo era4 -old1000 -old1900 -modern
Harper Lee | 3 | woman us novelist ~liked photo era4 -old1000 -old1900 -modern
John Steinbeck | 3 | man us novelist nobel fnjohn uscalif ~beard photo era4 -old1000 -old1900 -modern fame1950
Homer | 3 | man greece poet ~myth beard aged ~madeup era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Dante Alighieri / Dante | 3 | man it poet ~faith hat ~onbanknote era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Miguel de Cervantes / Cervantes | 2 | man es novelist ~soldier beard ~onbanknote era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Leo Tolstoy | 3 | man russia novelist beard aged photo era3 ~era4 -old1000 old1900 -modern fame1950
Fyodor Dostoevsky | 2 | man russia novelist beard photo era3 -old1000 -old1900 -modern fame1950
Victor Hugo | 3 | man fr novelist poet beard aged photo era3 -old1000 -old1900 -modern fame1850 fame1950
Jules Verne | 3 | man fr novelist scifiwriter beard photo era3 ~era4 -old1000 old1900 -modern fame1950
Hans Christian Andersen | 3 | man nordic kidsauthor ~tale ~poet photo era3 -old1000 -old1900 -modern fame1850 fame1950
the Brothers Grimm / Jacob Grimm / Wilhelm Grimm | 3 | man de twopeople kidsauthor ~tale ~magic photo ~era2 era3 -old1000 -old1900 -modern fame1850 fame1950
Aesop | 3 | man greece kidsauthor ~tale ~beard ~madeup era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Mary Shelley | 3 | woman uk novelist horrorwriter ~scifiwriter ~scary ~halloween ~photo era3 -old1000 -old1900 -modern fame1850 fame1950
Bram Stoker | 2 | man ie novelist horrorwriter ~scary ~halloween beard photo era3 era4 -old1000 old1900 -modern fame1950
H. G. Wells | 2 | man uk novelist scifiwriter beard photo era3 era4 -old1000 old1900 -modern fame1950
Oscar Wilde | 3 | man ie uk playwright novelist ~funny darkhair photo era3 -old1000 old1900 -modern fame1950
Johann Wolfgang von Goethe / Goethe | 2 | man de poet playwright novelist era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Louisa May Alcott | 3 | woman us novelist ~kidsauthor usboston photo era3 -old1000 -old1900 -modern fame1950
Laura Ingalls Wilder | 2 | woman us kidsauthor wildwest farm ~tv ~aged photo ~era3 era4 -old1000 old1900 -modern fame1950
Beatrix Potter | 3 | woman uk kidsauthor painter nature ~garden photo ~era3 era4 -old1000 old1900 -modern fame1950
A. A. Milne | 3 | man uk kidsauthor ~disney photo ~era3 era4 -old1000 old1900 -modern fame1950
L. Frank Baum | 2 | man us kidsauthor scifiwriter ~magic ~film beard photo ~era3 era4 -old1000 old1900 -modern fame1950
E. B. White | 2 | man us kidsauthor photo era4 -old1000 old1900 -modern fame1950
Herman Melville | 3 | man us novelist sea beard ~usboston photo era3 -old1000 -old1900 -modern ~fame1850 fame1950
Henry David Thoreau | 2 | man us thinker nature forest beard usboston photo era3 -old1000 -old1900 -modern fame1950
Shel Silverstein | 3 | man us poet kidsauthor ~cartoonist ~music beard bald photo era4 -old1000 -old1900 -modern
Robert Louis Stevenson | 2 | man uk novelist ~kidsauthor ~sea beard photo era3 -old1000 -old1900 -modern fame1950
Jonathan Swift | 2 | man ie novelist ~scifiwriter ~faith powdered era2 -old1000 -old1900 -modern ~c1500s c1700s fame1850 fame1950
Daniel Defoe | 2 | man uk novelist ~sea powdered era2 -old1000 -old1900 -modern c1500s c1700s fame1850 fame1950
J. D. Salinger | 2 | man us novelist ~usny photo era4 -old1000 -old1900 -modern ~fame1950
R. L. Stine | 3 | man us kidsauthor horrorwriter ~scary ~halloween ~tv photo era4 -old1000 -old1900 -modern ?living
Eric Carle | 3 | man us kidsauthor painter beard aged ~nature ~de photo era4 -old1000 -old1900 -modern
Maurice Sendak | 2 | man us kidsauthor painter ~beard photo era4 -old1000 -old1900 -modern
George R. R. Martin | 3 | man us novelist scifiwriter ~tv beard glasses hat aged photo ~era4 ~era5 -old1000 -old1900 -modern living
Stan Lee | 3 | man us comic ~cartoonist ~film ~actor glasses beard aged liked usny photo era4 -old1000 -old1900 -modern
@ person -nature
Charles Schulz | 3 | man us cartoonist comic ~writer ~kids fncharles liked photo era4 -old1000 -old1900 -modern ~fame1950
// Painters, sculptors and builders
@ person -nature painter
Leonardo da Vinci / Leonardo | 5 | man it monalisa ninjaturtle inventor ~scientist ~sculptor beard aged clever liked era2 -old1000 -old1900 -modern middleages ~c1500s fame1850 fame1950
Michelangelo | 4 | man it sculptor ninjaturtle ~architect ~faith beard era2 -old1000 -old1900 -modern ~middleages c1500s fame1850 fame1950
Raphael | 3 | man it ninjaturtle darkhair era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Donatello | 3 | man it sculptor ninjaturtle beard era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Vincent van Gogh / Van Gogh | 5 | man nl ~fr starrynight redhair beard ~hat ~era4 liked photo era3 -old1000 -old1900 -modern fame1950
Pablo Picasso | 5 | man es fr ~sculptor bald ~aged photo ~era3 era4 -old1000 old1900 -modern fame1950
Claude Monet | 4 | man fr impressionist garden ~nature beard aged ~hat photo era3 era4 -old1000 old1900 -modern fame1950
Pierre-Auguste Renoir / Renoir | 2 | man fr impressionist beard ~aged photo era3 era4 -old1000 old1900 -modern fame1950
Edgar Degas | 2 | man fr impressionist ~sculptor beard ballet photo era3 era4 -old1000 old1900 -modern fame1950
Henri Matisse | 2 | man fr beard glasses ~colorful photo ~era3 era4 -old1000 old1900 -modern fame1950
Rembrandt | 3 | man nl beard hat era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Johannes Vermeer / Vermeer | 3 | man nl era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Salvador Dalí | 3 | man es beard darkhair photo era4 -old1000 -old1900 -modern fame1950
Andy Warhol | 3 | man us ~film usny ~colorful ~blond ~glasses photo era4 -old1000 -old1900 -modern
Frida Kahlo | 4 | woman mexico darkhair ~hat ~colorful onbanknote liked photo era4 -old1000 -old1900 -modern fame1950
Georgia O'Keeffe | 3 | woman us desert ~nature aged photo ~era3 era4 -old1000 old1900 -modern fame1950
Edvard Munch | 3 | man nordic ~scary photo era3 era4 -old1000 old1900 -modern fame1950
Gustav Klimt | 2 | man de beard ~gold photo ~era3 era4 -old1000 old1900 -modern fame1950
Jackson Pollock | 2 | man us ~colorful ~bald ~usny photo era4 -old1000 -old1900 -modern fame1950
Norman Rockwell | 3 | man us photo era4 -old1000 old1900 -modern fame1950
Grant Wood | 1 | man us farm glasses photo ~era3 era4 -old1000 old1900 -modern fame1950
Bob Ross | 4 | man us host tv nature beard darkhair liked photo era4 -old1000 -old1900 -modern
Hokusai | 1 | man japan sea aged -photo ~era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
Auguste Rodin | 2 | man fr sculptor -painter beard aged photo era3 era4 -old1000 old1900 -modern fame1950
Banksy | 3 | ?man uk ?living ~costume ~street photo era5 -old1000 -old1900 -modern
@ person -nature architect
Frank Lloyd Wright | 3 | man us ~hat aged photo ~era3 era4 -old1000 old1900 -modern fame1950
Gustave Eiffel | 3 | man fr ~inventor beard photo era3 era4 -old1000 old1900 -modern fame1950
// Composers of old
@ person -nature oldcomposer music
Wolfgang Amadeus Mozart / Mozart | 5 | man de operas pianist plays ~child powdered ~film liked ~onbanknote era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Ludwig van Beethoven / Beethoven | 5 | man de pianist plays darkhair ~aged liked era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
Johann Sebastian Bach / Bach | 4 | man de plays ~faith powdered ~aged era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Antonio Vivaldi | 3 | man it plays ~operas faith redhair ~powdered era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Pyotr Ilyich Tchaikovsky / Tchaikovsky | 3 | man russia ~christmas beard aged ballet photo era3 -old1000 -old1900 -modern fame1950
Frédéric Chopin | 3 | man russia fr pianist plays photo era3 -old1000 -old1900 -modern fame1850 fame1950
George Frideric Handel / Handel | 3 | man de uk operas plays ~christmas ~faith powdered fngeorge era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Franz Schubert | 2 | man de glasses ~pianist plays era3 -old1000 -old1900 -modern fame1850 fame1950
Johannes Brahms | 3 | man de pianist plays beard aged photo era3 -old1000 -old1900 -modern fame1950
Richard Wagner | 2 | man de operas ~hat ~beard photo era3 -old1000 -old1900 -modern ~fame1850 fame1950
Giuseppe Verdi | 2 | man it operas beard aged ~hat photo era3 -old1000 old1900 -modern fame1850 fame1950
Giacomo Puccini | 1 | man it operas beard photo era3 era4 -old1000 old1900 -modern fame1950
Johann Strauss II / Johann Strauss | 2 | man de dances plays beard regnal photo era3 -old1000 -old1900 -modern ~fame1850 fame1950
George Gershwin | 3 | man us ~oldcomposer pianist plays fngeorge photo era4 -old1000 old1900 -modern fame1950
John Philip Sousa | 2 | man us ~oldcomposer ~soldier beard fnjohn photo era3 era4 -old1000 old1900 -modern fame1950
Scott Joplin | 2 | man us ~oldcomposer pianist plays photo era3 era4 -old1000 old1900 -modern fame1950
// Thinkers and teachers of faith
@ person man -nature
Socrates | 4 | greece thinker school beard bald aged violent era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Plato | 3 | greece thinker writer school beard aged era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Aristotle | 4 | greece thinker ~scientist school beard ~aged era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Confucius | 3 | china thinker school ~faith ~founderfaith beard aged era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Lao Tzu / Laozi | 2 | china thinker faith ~founderfaith beard aged ~madeup era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
the Buddha / Buddha / Siddhartha Gautama | 4 | india asia thinker faith founderfaith nonviolence ~royal ~liked ~clever ~holidayname era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Jesus / Jesus Christ | 4 | mideast thinker faith founderfaith ~nonviolence christmas beard violent liked ~winter ~clever holidayname era1 era2 ~old1000 -old1900 -modern ~bc fame1850 fame1950
Muhammad / the Prophet Muhammad | 3 | mideast thinker faith ~founderfaith leader ?beard ~clever era1 era2 ~old1000 -old1900 -modern middleages fame1850 fame1950
Saint Patrick | 3 | ie ~uk saint faith ~middleages beard ~hat ~green ~party holidayname era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Saint Nicholas | 3 | mideast saint faith christmas beard aged ~hat ~red ~winter ~holidayname era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Saint Francis of Assisi | 2 | it saint faith nature ~beard era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Saint Valentine | 3 | it saint faith love ~violent holidayname era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Martin Luther | 3 | de faith thinker founderfaith ~clever ~hat era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Pope John Paul II | 4 | it russia pope saint faith ~leader regnal hat aged fnjohn liked photo era4 -old1000 -old1900 -modern
Pope Francis | 4 | it latin pope faith ~leader hat ~glasses aged liked photo era5 -old1000 -old1900 -modern
Pope Leo XIV | 2 | it us pope faith ~leader regnal hat ~latin photo era5 -old1000 -old1900 -modern living
the Dalai Lama | 3 | asia ~china ~india faith thinker ~leader nobel nonviolence bald aged liked ~clever glasses photo era4 -old1000 -old1900 -modern ?living
Desmond Tutu | 1 | africa faith civilrights nobel ~nonviolence aged glasses photo era4 -old1000 -old1900 -modern
Karl Marx | 3 | de ~uk thinker writer communist ~money beard aged photo era3 -old1000 -old1900 -modern ~fame1850 fame1950
Friedrich Nietzsche | 2 | de thinker writer beard photo era3 -old1000 old1900 -modern fame1950
René Descartes | 2 | fr thinker mathematician beard era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Niccolò Machiavelli | 2 | it thinker writer era2 -old1000 -old1900 -modern ~middleages c1500s fame1850 fame1950
Sun Tzu | 3 | china thinker soldier war ~writer beard era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Adam Smith | 2 | uk thinker money ~onbanknote ~powdered era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Nostradamus | 3 | fr ~thinker medic ~magic beard hat era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
@ person woman -nature
Joan of Arc | 4 | fr saint soldier war faith ~leader ~child ~hat ~costume violent liked era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Mother Teresa | 4 | india saint nobel faith ~health ~nonviolence hat aged liked photo era4 -old1000 -old1900 -modern
// Rulers of the ancient world
@ person -nature leader
Julius Caesar | 5 | man it soldier conqueror dictator war ~emperor violent ~bald hat era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Augustus / Caesar Augustus | 3 | man it emperor hat era1 era2 ~old1000 -old1900 -modern ~bc fame1850 fame1950
Nero | 3 | man it emperor ~beard ~plays ~music era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Caligula | 2 | man it emperor violent era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Marcus Aurelius | 2 | man it emperor thinker beard era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Constantine the Great | 2 | man it ~mideast emperor thegreat ~faith ~namedplace era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Cleopatra | 5 | woman egypt ~greece ~it royal darkhair hat ~love liked era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Tutankhamun / King Tut | 4 | man egypt royal child hat ~beard gold era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Ramses II / Ramesses the Great | 3 | man egypt royal regnal ~thegreat hat ~beard ~aged era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Nefertiti | 3 | woman egypt royal ~leader hat era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Hatshepsut | 1 | woman egypt royal hat era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Alexander the Great | 4 | man greece ~egypt ~asia royal thegreat conqueror soldier war namedplace ~horseback ~blond ~mideast era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Leonidas | 3 | man greece royal soldier war hat beard ~strong ~film diedbattle era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Hannibal | 3 | man africa soldier war ~mountain ~conqueror beard -leader era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Spartacus | 3 | man it soldier revolutionary ~outlaw ~strong ~film -leader diedbattle era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Attila the Hun | 3 | man europe ~asia royal conqueror soldier war ~middleages beard ~danger ~scary era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Qin Shi Huang | 2 | man china emperor ~conqueror hat ~beard era1 era2 ~old1000 -old1900 -modern bc fame1850 fame1950
Boudica | 2 | woman uk royal soldier war revolutionary ~redhair era1 era2 ~old1000 -old1900 -modern fame1850 fame1950
Charlemagne | 3 | man fr de royal emperor conqueror ~thegreat ~fncharles beard hat era1 era2 ~old1000 -old1900 -modern middleages fame1850 fame1950
// Rulers of the Middle Ages
@ person -nature leader
William the Conqueror | 3 | man uk fr royal conqueror soldier war ~beard ~hat fnwilliam era2 old1000 -old1900 -modern middleages fame1850 fame1950
Richard the Lionheart / Richard I | 3 | man uk ~fr ~mideast royal soldier war regnal beard ~hat ~diedbattle era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Genghis Khan | 4 | man asia ~china royal emperor conqueror soldier war beard hat horseback ~danger ~scary era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Kublai Khan | 2 | man asia china emperor ~conqueror beard era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Saladin | 2 | man mideast egypt royal soldier war beard ~hat era2 old1000 -old1900 -modern middleages fame1850 fame1950
Vlad the Impaler / Vlad Dracula | 3 | man russia royal soldier war beard hat ~scary ~halloween ~danger ~diedbattle era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Montezuma / Moctezuma | 3 | man mexico royal emperor hat ~gold era2 -old1000 -old1900 -modern middleages c1500s fame1850 fame1950
Mansa Musa | 2 | man africa royal emperor richest money ~gold hat era2 -old1000 -old1900 -modern middleages fame1850 fame1950
William Wallace | 3 | man uk soldier war ~revolutionary ~ledindependence violent ~film -leader fnwilliam era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Ivan the Terrible | 3 | man russia royal emperor beard hat ~scary era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Kamehameha the Great / Kamehameha I | 1 | man us royal thegreat soldier war ~conqueror hat ~regnal holidayname era2 ~era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
// Kings and queens, 1500 to 1900
@ person -nature leader royal
Henry VIII / Henry the Eighth | 5 | man uk regnal ~faith ~founderfaith beard hat ~redhair era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Elizabeth I / Queen Elizabeth I | 4 | woman uk regnal redhair ~hat ~namedplace era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Mary, Queen of Scots | 2 | woman uk ~fr violent ~hat era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Queen Isabella / Isabella I of Spain | 2 | woman es ~reachedamerica regnal hat era2 -old1000 -old1900 -modern middleages fame1850 fame1950
Louis XIV / the Sun King | 3 | man fr regnal powdered ~fashion ~namedplace era2 -old1000 -old1900 -modern c1500s ~c1700s fame1850 fame1950
Louis XVI | 2 | man fr regnal powdered violent era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Marie Antoinette | 4 | woman fr ~de -leader powdered ~fashion violent era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Peter the Great | 3 | man russia emperor thegreat ~namedplace beard era2 -old1000 -old1900 -modern ~c1500s c1700s fame1850 fame1950
Catherine the Great | 3 | woman russia ~de emperor thegreat ~powdered ~hat era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Shah Jahan | 1 | man india emperor ~love ~architect beard hat era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
George III / King George III | 3 | man uk regnal amrevolution powdered fngeorge era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Queen Victoria | 4 | woman uk ~india ~emperor namedplace aged ~hat ~holidayname photo era3 -old1000 old1900 -modern fame1850 fame1950
Napoleon Bonaparte / Napoleon | 5 | man fr ~it emperor ~royal conqueror soldier war ~dictator hat darkhair ~horseback era2 era3 -old1000 -old1900 -modern c1700s fame1850 fame1950
Kaiser Wilhelm II / Wilhelm II | 2 | man de emperor regnal worldwar1 war beard hat ~fnwilliam photo era3 era4 -old1000 old1900 -modern fame1950
Nicholas II / Tsar Nicholas II | 2 | man russia emperor regnal worldwar1 beard violent photo era3 era4 -old1000 old1900 -modern fame1950
Shaka Zulu / Shaka | 1 | man africa soldier war conqueror violent ~era2 era3 -old1000 -old1900 -modern fame1850 fame1950
// Leaders since 1800
@ person -nature leader
Simón Bolívar | 3 | man latin president soldier war ledindependence revolutionary namedplace onbanknote darkhair ~politician ~era2 era3 -old1000 -old1900 -modern fame1850 fame1950
Otto von Bismarck | 2 | man de ~president beard bald ~hat politician photo era3 -old1000 -old1900 -modern fame1950
Oliver Cromwell | 2 | man uk soldier war revolutionary ~dictator ~politician era2 -old1000 -old1900 -modern c1500s fame1850 fame1950
Winston Churchill | 5 | man uk president worldwar2 war ~worldwar1 famousspeech nobel ~writer ~painter bald aged ~hat onbanknote liked politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Adolf Hitler | 4 | man de dictator ~president worldwar2 war ~worldwar1 ~soldier beard darkhair ~scary ~conqueror ~politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Joseph Stalin | 4 | man russia dictator communist ~president worldwar2 war beard darkhair ~scary ~namedplace ~politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Benito Mussolini | 3 | man it dictator president worldwar2 war bald violent politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Vladimir Lenin | 3 | man russia communist revolutionary ~president bald beard ~dictator ~namedplace ~politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Mao Zedong / Chairman Mao | 3 | man china communist revolutionary ~president onbanknote dictator ~coldwar ~politician darkhair photo era4 -old1000 old1900 -modern fame1950
Mahatma Gandhi / Gandhi | 5 | man india ~uk ~africa ~leader ledindependence nonviolence ~civilrights ~thinker ~faith bald glasses aged violent onbanknote liked ~revolutionary ~holidayname ~politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Jawaharlal Nehru | 1 | man india president ledindependence hat politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Indira Gandhi | 2 | woman india president violent politician ~darkhair ~aged photo era4 -old1000 -old1900 -modern
Nelson Mandela | 5 | man africa president civilrights nobel aged onbanknote liked ~holidayname politician photo era4 -old1000 -old1900 -modern
Fidel Castro | 3 | man latin president dictator communist revolutionary coldwar soldier beard hat ~aged darkhair ~politician photo era4 -old1000 -old1900 -modern
Che Guevara | 3 | man latin communist revolutionary soldier medic ~leader beard hat darkhair violent ~coldwar photo era4 -old1000 -old1900 -modern
Charles de Gaulle | 2 | man fr president soldier war worldwar2 ~hat fncharles politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Margaret Thatcher | 3 | woman uk president ~coldwar ~aged politician ~blond photo era4 -old1000 -old1900 -modern
Mikhail Gorbachev | 3 | man russia president communist coldwar nobel bald politician photo era4 -old1000 -old1900 -modern
Nikita Khrushchev | 2 | man russia communist coldwar ~president bald politician photo era4 -old1000 old1900 -modern ~fame1950
Vladimir Putin | 4 | man russia president ?dictator ~war ~bald politician photo era5 -old1000 -old1900 -modern living
Xi Jinping | 2 | man china president communist ?dictator darkhair politician photo era5 -old1000 -old1900 -modern living
Kim Jong Un | 3 | man asia dictator communist darkhair ~politician photo era5 -old1000 -old1900 modern living
Emperor Hirohito / Hirohito | 2 | man japan royal emperor worldwar2 war glasses beard photo era4 -old1000 -old1900 -modern fame1950
Ho Chi Minh | 2 | man asia communist revolutionary ledindependence president namedplace onbanknote beard aged ~politician photo ~era3 era4 -old1000 old1900 -modern fame1950
Golda Meir | 1 | woman mideast president aged politician photo era4 -old1000 old1900 -modern
Angela Merkel | 2 | woman de president politician ~blond photo era5 -old1000 -old1900 -modern living
Emmanuel Macron | 2 | man fr president ~darkhair politician photo era5 -old1000 -old1900 modern living
Justin Trudeau | 2 | man canada president darkhair ~beard politician photo era5 -old1000 -old1900 -modern living
Tony Blair | 2 | man uk president politician photo ~era4 ~era5 -old1000 -old1900 -modern living
Boris Johnson | 2 | man uk president blond politician photo era5 -old1000 -old1900 -modern living
Volodymyr Zelenskyy / Zelensky | 3 | man russia president war actor comedian ~beard darkhair ~film politician photo era5 -old1000 -old1900 modern living
Narendra Modi | 2 | man india president beard ~aged politician photo era5 -old1000 -old1900 -modern living
Saddam Hussein | 3 | man mideast president dictator war beard darkhair violent ~politician photo era4 -old1000 -old1900 -modern
Eva Perón / Evita | 2 | woman latin ~leader blond ~film ~politician ~famousspeech ~liked photo era4 -old1000 -old1900 -modern fame1950
// The British royal family today
@ person -nature royal uk
Queen Elizabeth II / the Queen / Elizabeth II | 5 | woman leader regnal ~canada ~aus hat aged onbanknote liked photo era4 -old1000 -old1900 -modern fame1950
King Charles III / Prince Charles / Charles III | 4 | man leader regnal ~nature onbanknote ~aged fncharles ~bald photo era4 -old1000 -old1900 -modern living
Princess Diana / Lady Diana / Diana, Princess of Wales | 4 | woman blond ~fashion liked ~rule photo era4 -old1000 -old1900 -modern
Prince William | 3 | man fnwilliam ~rule bald photo ~era4 ~era5 -old1000 -old1900 modern living
Prince Harry | 3 | man ~us redhair beard ~soldier ~rule ~uscalif photo ~era4 ~era5 -old1000 -old1900 modern living
Catherine, Princess of Wales / Kate Middleton | 3 | woman darkhair ~fashion ~rule photo era5 -old1000 -old1900 modern living
// Soldiers and commanders
@ person man -nature soldier war
George S. Patton / George Patton | 3 | us worldwar2 hat fngeorge photo ~era3 era4 -old1000 old1900 -modern fame1950
Douglas MacArthur | 2 | us worldwar2 hat glasses photo ~era3 era4 -old1000 old1900 -modern fame1950
Robert E. Lee | 3 | us uscivilwar beard aged ~horseback confederate photo era3 -old1000 -old1900 -modern fame1950
Stonewall Jackson | 2 | us uscivilwar beard confederate ~diedbattle photo era3 -old1000 -old1900 -modern fame1950
William Tecumseh Sherman | 2 | us uscivilwar beard fnwilliam photo era3 -old1000 -old1900 -modern fame1950
George Armstrong Custer | 3 | us wildwest uscivilwar ~horseback blond beard fngeorge diedbattle photo era3 -old1000 -old1900 -modern fame1950
the Duke of Wellington | 2 | uk president ~politician photo ~era2 era3 -old1000 -old1900 -modern ~c1700s fame1850 fame1950
Horatio Nelson / Admiral Nelson | 2 | uk sea hat diedbattle era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
Erwin Rommel | 2 | de worldwar2 africa desert hat photo ~era3 era4 -old1000 old1900 -modern fame1950
// A few more
@ person -nature
Harry Houdini | 4 | man us ~russia magic ~actor darkhair liked ~usny photo ~era3 era4 -old1000 old1900 -modern fame1950
Emmeline Pankhurst | 1 | woman uk suffrage civilrights ~hat photo ~era3 era4 -old1000 old1900 -modern fame1950
Malala Yousafzai / Malala | 3 | woman asia nobel civilrights school ~child hat liked photo era5 -old1000 -old1900 modern living
Greta Thunberg | 2 | woman nordic nature ~child ~blond photo era5 -old1000 -old1900 modern living
William Penn | 2 | man us uk ~leader faith ~hat fnwilliam ~namedplace ~politician era2 -old1000 -old1900 -modern c1500s ~c1700s fame1850 fame1950
the Earl of Sandwich / John Montagu | 1 | man uk food powdered fnjohn era2 -old1000 -old1900 -modern c1700s fame1850 fame1950
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
