/* What the genie knows about places: countries, US states, cities, landmarks, mountains and seas, kinds of places, and a few from stories */
(function () {
  const P = { id: 'places', qs: `
= What kind of place
pcountry | {Is} a country? | nation land
pstate | {Is} one of the fifty US states? | american state usa
pcity | {Is} a city or a town? | town urban village
pcapital | {Is} the capital of a country? | capital city government
pstcap | {Is} the capital of a US state? | capital state city
pcontinent | {Is} a whole continent? | continent
pisland | {Is} an island, or on islands? | island isle
pbuilding | {Is} a building? | house built structure
pinside | Can you go inside {it}? | enter indoors room roof
proom | {Is} a room in a house or another building? | room
phome | {Is} a home, where people live? | live house dwelling
ptower | {Is} a tower or a skyscraper? | tall high tower
pbridge | {Is} a bridge? | cross river
pstatue | {Is} a statue or a monument? | memorial sculpture arch
pwall | {Is} a wall? | wall
ppalace | {Is} a castle or a palace? | king queen royal castle
pruin | {Is} in ruins, or a very old site? | ancient remains ruins
pmuseum | {Is} a museum, or famous for {its} museums? | art museum paintings
ppark | {Is} a park or a garden? | park lawn green
= Mountains and water
pmount | {Is} a mountain, or a range of mountains? | peak hill climb
pvolcano | {Is} a volcano? | lava eruption
pwaters | {Is} a body of water, like a lake, a river or a sea? | lake river sea ocean water
priver | {Is} a river? | river stream flow
psea | {Is} an ocean or a sea? | ocean sea
pwaterfall | {Is} a waterfall? | falls
= Where on Earth
psam | {Is} in South America? | south america continent
pcentral | {Is} in Central America or the Caribbean? | caribbean central america islands
pcoast | {Is} on the sea, with a coast? | coast beach shore landlocked ocean
patlantic | {Is} on the Atlantic Ocean? | atlantic ocean coast
ppacific | {Is} on the Pacific Ocean? | pacific ocean coast
pmed | {Is} on the Mediterranean Sea? | mediterranean sea coast
pgulf | {Is} on the Gulf of Mexico? | gulf of america coast
psouth | {Is} south of the equator? | southern hemisphere equator
pbordus | {Does} share a border with the United States? | neighbor border usa
pbordcan | {Does} share a border with Canada? | neighbor border
pbordmex | {Does} share a border with Mexico? | neighbor border
pbordchina | {Does} share a border with China? | neighbor border
pbordrus | {Does} share a border with Russia? | neighbor border
pbordfr | {Does} share a border with France? | neighbor border
pbordde | {Does} share a border with Germany? | neighbor border
pbordbr | {Does} share a border with Brazil? | neighbor border
= In the United States
pwest | {Is} in the western United States? | west coast usa
pmidwest | {Is} in the Midwest? | middle america usa
psouthus | {Is} in the American South? | southern usa
pnortheast | {Is} in the Northeast or New England? | new england east coast usa
pmissis | {Is} on the Mississippi River? | mississippi river
pgreatl | {Is} on one of the Great Lakes? | great lakes erie michigan superior ontario huron
pdirname | Does {its} name start with New, North, South or West? | name letters
pcolony | {Was} one of the thirteen colonies? | colonies independence history
ptornado | {Is} known for tornadoes? | tornado twister storm
= How big
ptexas | {Is} bigger than Texas? | size area large
p100m | Do more than 100 million people live there? | population people crowded
pmillion | Do more than a million people live there? | population people
ptall | {Is} more than 300 meters tall? | 1000 feet tall high height
precord | {Is} the biggest, tallest or longest of {its} kind in the world? | record largest highest longest
ptiny | {Is} famous for being tiny? | small little smallest
= The flag
pflagred | Is there red on {its} flag? | flag color
pflagblue | Is there blue on {its} flag? | flag color
pflagwhite | Is there white on {its} flag? | flag color
pflaggreen | Is there green on {its} flag? | flag color
pflagyellow | Is there yellow or gold on {its} flag? | flag color
pflagblack | Is there black on {its} flag? | flag color
pflagorange | Is there orange on {its} flag? | flag color
pflagstar | Is there a star on {its} flag? | flag
pflagcross | Is there a cross on {its} flag? | flag
pflagsun | Is there a circle or a sun on {its} flag? | flag
pflagmoon | Is there a crescent moon on {its} flag? | flag
= Languages
plangen | Do people there speak English? | language english
plangsp | Do people there speak Spanish? | language spanish
plangfr | Do people there speak French? | language french
plangar | Do people there speak Arabic? | language arabic
plangpt | Do people there speak Portuguese? | language portuguese
plangde | Do people there speak German? | language german
prain | {Is} known for lots of rain? | rainy wet weather
= Famous for
famtower | {Is} famous for a tower? | tower
fambridge | {Is} famous for a bridge? | bridge
famwine | {Is} famous for wine? | wine grapes vineyards
famcheese | {Is} famous for cheese? | cheese
fambeer | {Is} famous for beer? | beer
famchoc | {Is} famous for chocolate? | chocolate cocoa
famcoffee | {Is} famous for coffee? | coffee
famtemple | {Is} famous for temples? | temple buddha
fambeach | {Is} famous for beaches? | beach sand vacation
famcastle | {Is} famous for castles? | castle
famking | {Does} have a king, a queen or an emperor today? | king queen monarchy royal
famsoccer | {Is} famous for soccer? | soccer football
famski | {Is} famous for skiing? | ski snow winter sports
famcars | {Is} famous for making cars? | car auto
famfilm | {Is} famous for making films? | movies film industry
famtech | {Is} famous for computers and tech companies? | tech technology internet
famoil | {Is} famous for oil? | oil petroleum
famgold | {Is} famous for gold or diamonds? | gold diamonds mines
famcasino | {Is} famous for gambling and casinos? | casino gambling
famcarnival | {Is} famous for a carnival or Mardi Gras? | carnival parade festival
fampyramid | {Does} have pyramids? | pyramid
famcanal | {Is} famous for canals? | canal boat
famcowboy | {Is} famous for cowboys and ranches? | cowboy ranch cattle horse
famfarm | {Is} famous for farms with fields of corn or wheat? | farm corn wheat fields
famfruit | {Is} famous for a fruit grown there? | fruit orange peach apple pineapple
fampotato | {Is} famous for potatoes? | potato
famseafood | {Is} famous for fish or seafood? | fish lobster seafood
fammaple | {Is} famous for maple trees and maple syrup? | maple syrup
polymp | {Has} hosted the Olympic Games? | olympics games
= What you do there
pbuy | Do people go there to buy things? | shop store shopping
peat | Do people go there to eat or drink? | food restaurant
pfun | Do people go there to have fun? | fun play entertainment
panimals | Would you see lots of animals there? | animals wildlife
pswim | Can you swim there? | swim water
punder | {Is} under the ground? | underground below
pdome | {Does} have a big dome? | dome roof
> pcapital : pcity
> pstcap : pcity
> pisland : pcoast
> patlantic : pcoast
> ppacific : pcoast
> pmed : pcoast
> pgulf : pcoast
> pwest : us
> pmidwest : us
> psouthus : us
> pnortheast : us
> pvolcano : pmount mountain hot danger
> pmount : mountain
> priver : pwaters water wet long
> psea : pwaters water wet sea
> pwaterfall : water wet noise
> pwaters : water wet
> ppalace : pbuilding pinside
> phome : pinside
> proom : pinside
> pdome : pbuilding pinside
> pcontinent : ptexas
> famski : snow
> famcasino : money
> pflagred : ~red
> pflagblue : ~blue
> pflagwhite : ~white
> pflaggreen : ~green
> pflagyellow : ~yellow
> pflagblack : ~black
> pflagorange : ~orange
`, ents: `
@ place pcountry one ~made old1900 pmillion s9
the United States / USA / America / the US | 5 | us patlantic ppacific pgulf pbordcan pbordmex ptexas p100m pflagred pflagblue pflagwhite pflagstar plangen ~plangsp polymp famfilm famtech ~famcars ~famcowboy ~famoil ~fambeach ~hot ~cold ~snow ~desert ~mountain ~money ~rule
Canada | 5 | canada patlantic ppacific pbordus pgreatl ptexas pflagred pflagwhite plangen plangfr polymp fammaple cold snow ~famski ~famking ~nature ~forest ~panimals ~mountain
Mexico | 5 | mexico patlantic ppacific pgulf pbordus ptexas p100m pflaggreen pflagwhite pflagred plangsp polymp fampyramid fambeach hot ~tropic ~old1000 ~famsoccer ~music ~food ~desert
Cuba | 4 | latin pcentral pisland ~patlantic ~pgulf pflagred pflagwhite pflagblue pflagstar plangsp hot tropic ~fambeach ~music ~sea
Jamaica | 3 | latin pcentral pisland ~patlantic pflaggreen pflagyellow pflagblack ~pflagcross plangen hot tropic fambeach ~famcoffee ~famking music ~sea
Haiti | 3 | latin pcentral ~pisland ~patlantic pflagblue pflagred ~pflagwhite plangfr hot tropic pcoast
the Dominican Republic | 3 | latin pcentral ~pisland patlantic pflagblue pflagred pflagwhite pflagcross plangsp hot tropic fambeach ~sport
the Bahamas | 3 | latin pcentral pisland patlantic pflagblue pflagyellow pflagblack plangen hot ~tropic fambeach ~famking sea -pmillion pswim
Costa Rica | 3 | latin pcentral ppacific ~patlantic pflagblue pflagwhite pflagred plangsp hot tropic panimals nature forest ~famcoffee ~fambeach ~famfruit
Panama | 3 | latin pcentral ppacific patlantic pflagred pflagblue pflagwhite pflagstar plangsp hot tropic famcanal ~old1900 ~travel
Guatemala | 2 | latin pcentral ppacific ~patlantic pbordmex pflagblue pflagwhite plangsp hot tropic ~fampyramid ~famcoffee ~old1000 ~mountain
El Salvador | 1 | latin pcentral ppacific pflagblue pflagwhite plangsp hot tropic ~famcoffee ~fambeach
Belize | 1 | latin pcentral ~patlantic pbordmex pflagblue pflagred pflagwhite plangen ~plangsp hot tropic ~famking ~fampyramid ~fambeach -pmillion ~old1900 pcoast
Brazil | 5 | latin psam patlantic psouth ptexas p100m pflaggreen pflagyellow pflagblue pflagwhite pflagstar ~pflagsun plangpt polymp famsoccer famcarnival famcoffee fambeach panimals hot tropic forest nature ~music ~dances
Argentina | 4 | latin psam patlantic psouth pbordbr ptexas pflagblue pflagwhite pflagsun ~pflagyellow plangsp famsoccer famwine ~famcowboy ~cold ~snow ~mountain ~dances
Chile | 3 | latin psam ppacific psouth ~ptexas pflagred pflagwhite pflagblue pflagstar plangsp famwine mountain long ~snow ~cold ~desert ~famski
Peru | 3 | latin psam ppacific psouth pbordbr ptexas pflagred pflagwhite plangsp mountain fampotato ~desert ~tropic ~old1000 ~panimals
Colombia | 3 | latin psam ppacific ~patlantic pbordbr ptexas pflagyellow pflagblue pflagred plangsp hot tropic famcoffee ~mountain ~fambeach
Venezuela | 2 | latin psam patlantic pbordbr ptexas pflagyellow pflagblue pflagred pflagstar plangsp hot tropic famoil ~sport
Ecuador | 2 | latin psam ppacific ~psouth pflagyellow pflagblue pflagred plangsp ~tropic ~hot mountain ~famfruit ~panimals
Bolivia | 2 | latin psam psouth pbordbr ptexas pflagred pflagyellow pflaggreen plangsp mountain ~cold ~snow
Uruguay | 2 | latin psam patlantic psouth pbordbr pflagblue pflagwhite pflagsun ~pflagyellow plangsp famsoccer ~famcowboy ~fambeach
Paraguay | 1 | latin psam psouth pbordbr pflagred pflagwhite pflagblue plangsp hot ~tropic
the United Kingdom / UK / Great Britain / Britain | 5 | uk pisland patlantic pflagred pflagwhite pflagblue pflagcross plangen famking polymp prain famsoccer ~old1000 ~cold ~famcastle ~rule ~famtower
England | 5 | uk ~pisland patlantic pflagred pflagwhite pflagcross plangen famking polymp prain famsoccer old1000 ~famcastle ~famcheese ~rule
Scotland | 4 | uk ~pisland patlantic pflagblue pflagwhite pflagcross plangen ~famking prain famcastle mountain old1000 ~cold ~snow ~myth ~music ~famseafood ~famsoccer
Wales | 3 | uk ~pisland patlantic pflagred pflaggreen pflagwhite plangen ~famking prain famcastle old1000 ~mountain ~music
Ireland | 4 | ie pisland patlantic pflaggreen pflagwhite pflagorange green plangen prain fambeer old1000 ~fampotato ~famcastle ~music ~dances ~nature
France | 5 | fr patlantic pmed pbordde ~ptexas pflagblue pflagwhite pflagred plangfr famtower famwine famcheese polymp fashion old1000 ~famsoccer ~famski ~famcastle ~love ~food ~pmuseum ~mountain ~fambeach
Germany | 5 | de ~patlantic pbordfr pflagblack pflagred pflagyellow plangde famcars fambeer polymp famsoccer famcastle ~old1000 ~cold ~snow ~christmas ~famtech pcoast
Italy | 5 | it pmed pbordfr pflaggreen pflagwhite pflagred famwine famcheese famsoccer polymp old1000 ~famcars ~fashion ~famski ~mountain ~faith ~love ~food ~famtower ~fambeach ~pruin ~pmuseum long ~hot
Spain | 5 | es patlantic pmed pbordfr pflagred pflagyellow plangsp famking famsoccer famwine polymp hot ~old1000 ~fambeach ~famcastle ~dances ~famfruit ~music
Portugal | 4 | es patlantic pflaggreen pflagred ~pflagyellow ~pflagsun plangpt famsoccer ~famwine ~famseafood ~fambeach ~old1000 ~hot
the Netherlands / Holland | 4 | nl ~patlantic pbordde pflagred pflagwhite pflagblue famking famcanal famcheese polymp flat ~fambeer ~famsoccer ~old1000 ~prain pcoast
Belgium | 3 | nl ~patlantic pbordfr pbordde pflagblack pflagyellow pflagred plangfr ~plangde famking famchoc fambeer polymp ~famsoccer ~fampotato ~old1000 pcoast
Switzerland | 4 | de pbordfr pbordde pflagred pflagwhite pflagcross plangde plangfr famcheese famchoc famski polymp money mountain snow cold ~old1000
Austria | 3 | de pbordde pflagred pflagwhite plangde famski polymp mountain snow ~cold music ~old1000 ~famcastle
Sweden | 3 | nordic ~patlantic pflagblue pflagyellow pflagcross famking polymp cold snow old1000 ~famcars ~forest ~music pcoast
Norway | 4 | nordic patlantic pbordrus pflagred pflagblue pflagwhite pflagcross famking famski polymp cold snow mountain old1000 ~famoil ~nature ~sea famseafood
Denmark | 3 | nordic ~patlantic pbordde pflagred pflagwhite pflagcross famking old1000 ~cold ~flat ~famcheese ~fambeer ~famcastle pcoast
Finland | 2 | nordic ~patlantic pbordrus pflagblue pflagwhite pflagcross polymp cold snow forest ~christmas ~famski ~old1000 pcoast
Iceland | 3 | nordic pisland patlantic pflagblue pflagred pflagwhite pflagcross cold snow nature old1000 -pmillion ~famseafood ~mountain
Greece | 4 | greece pmed pflagblue pflagwhite pflagcross polymp old1000 ~pisland ~myth ~famtemple ~fambeach ~pruin ~famcheese ~hot ~sea
Poland | 3 | russia ~patlantic pbordde ~pbordrus pflagred pflagwhite old1000 ~cold ~snow pcoast
Russia | 5 | russia asia ppacific ~patlantic pbordchina ptexas p100m pflagred pflagwhite pflagblue polymp cold snow precord ~old1000 ~famoil ~forest ~rule
Ukraine | 3 | russia pbordrus ~ptexas pflagblue pflagyellow famfarm ~war ~old1000 ~cold ~snow pcoast
the Czech Republic / Czechia | 2 | russia pbordde pflagred pflagwhite pflagblue fambeer ~famcastle ~old1000
Hungary | 2 | russia pflagred pflagwhite pflaggreen old1000
Romania | 2 | russia pflagblue pflagyellow pflagred ~halloween ~famcastle ~myth ~mountain pcoast
Croatia | 2 | europe pmed pflagred pflagwhite pflagblue ~fambeach ~famsoccer ~sea
Serbia | 2 | russia pflagred pflagblue pflagwhite ~old1000
Bulgaria | 2 | russia pflagwhite pflaggreen pflagred ~old1000 ~fambeach pcoast
Türkiye / Turkey | 4 | mideast ~europe ~asia pmed ~ptexas pflagred pflagwhite pflagmoon pflagstar ~old1000 ~hot ~famcoffee ~faith ~food
Monaco | 3 | ~fr pmed pbordfr pflagred pflagwhite famcasino ptiny ~famking ~fambeach ~sport -pmillion europe
Vatican City / the Vatican | 3 | it faith ptiny pflagyellow pflagwhite pmuseum ~rule ~old1000 -pmillion ~pcity
Luxembourg | 2 | ~nl europe pbordfr pbordde pflagred pflagwhite pflagblue ~plangfr ~plangde ptiny ~money ~famking -pmillion ~famcastle
Malta | 2 | europe pisland pmed pflagred pflagwhite ~pflagcross plangen ptiny ~hot old1000 ~fambeach -pmillion
Cyprus | 2 | europe ~mideast pisland pmed pflagwhite ~pflaggreen ~pflagorange ~hot ~fambeach old1000
China | 5 | china ppacific pbordrus ptexas p100m pflagred pflagyellow pflagstar polymp old1000 ~precord ~famtemple ~panimals ~famtech ~mountain ~desert ~famtower pcoast
Japan | 5 | japan pisland ppacific p100m pflagred pflagwhite pflagsun famking famtemple polymp famcars famtech old1000 ~famski ~snow ~mountain ~famtower ~famcastle famseafood
India | 5 | india pbordchina ptexas p100m pflagorange pflagwhite pflaggreen ~pflagblue ~pflagsun ~plangen hot famtemple ~famfilm old1000 ~faith ~precord ~tropic ~prain ~panimals ~mountain ~food pcoast
South Korea / Korea | 4 | asia ~ppacific pdirname pflagwhite pflagred pflagblue pflagblack pflagsun polymp famtech ~famcars ~music ~old1000 ~famski pcoast
North Korea | 3 | asia ~ppacific pdirname pbordchina ~pbordrus pflagred pflagblue pflagwhite pflagstar ~rule ~war ~old1000 ~cold pcoast
Vietnam | 3 | asia ~ppacific pbordchina ~p100m pflagred pflagyellow pflagstar hot tropic long ~famcoffee ~war ~old1000 ~food pcoast
Thailand | 4 | asia ~ppacific pflagred pflagwhite pflagblue famking famtemple fambeach hot tropic ~old1000 ~panimals ~food pcoast
the Philippines | 3 | asia pisland ppacific p100m pflagblue pflagred pflagwhite pflagyellow pflagstar pflagsun plangen hot tropic ~fambeach ~famfruit
Indonesia | 3 | asia pisland ~ppacific ~psouth ptexas p100m pflagred pflagwhite hot tropic ~fambeach ~famtemple ~panimals ~famcoffee
Malaysia | 2 | asia ~pisland ~ppacific pflagred pflagwhite pflagblue pflagyellow pflagmoon pflagstar famking hot tropic ~famtower ~forest pcoast
Singapore | 3 | asia ~china pisland pflagred pflagwhite pflagmoon pflagstar plangen ptiny hot tropic ~money ~pcity ~famtech
Pakistan | 3 | asia ~india ~mideast pbordchina ptexas p100m pflaggreen pflagwhite pflagmoon pflagstar ~plangen hot ~mountain ~desert ~old1900 ~sport pcoast
Bangladesh | 2 | asia ~india p100m pflaggreen pflagred pflagsun hot tropic ~prain ~flat ~old1900 pcoast
Nepal | 3 | asia ~india pbordchina pflagred pflagblue pflagwhite ~pflagsun ~pflagmoon mountain snow ~cold ~famtemple ~old1000
Sri Lanka | 2 | asia ~india pisland pflagyellow pflagorange pflaggreen pflagred hot tropic ~famtemple ~fambeach ~panimals ~old1000
Mongolia | 2 | asia ~china pbordchina pbordrus pflagred pflagblue pflagyellow ~cold ~snow ~desert ~famcowboy ~old1000 ~pflagsun
Afghanistan | 2 | asia ~mideast ~pbordchina ?pflagred ?pflagblack ?pflaggreen ?pflagwhite mountain ~desert ~war ~old1000 ~cold ~hot
Taiwan | 2 | asia ~china pisland ppacific pflagred pflagblue pflagwhite pflagsun famtech ~mountain ~hot ~tropic
Cambodia | 2 | asia pflagblue pflagred pflagwhite famtemple famking hot tropic old1000 ~pruin pcoast
Myanmar / Burma | 1 | asia pbordchina ~ptexas pflagyellow pflaggreen pflagred pflagwhite pflagstar famtemple hot tropic ~old1000 pcoast
Kazakhstan | 2 | asia ~russia pbordchina pbordrus ptexas pflagblue pflagyellow pflagsun ~desert ~cold ~snow ~famcowboy
the Maldives | 2 | asia ~india pisland pflagred pflaggreen pflagwhite pflagmoon hot tropic fambeach sea ptiny pswim -pmillion
Israel | 4 | mideast pmed pflagblue pflagwhite pflagstar faith hot ~desert ~plangar ~old1900 ~old1000 ~plangen ~famtech
Saudi Arabia | 4 | mideast asia ptexas pflaggreen pflagwhite plangar famking famoil hot desert faith ~old1900 pcoast
Iran | 3 | mideast asia ptexas pflaggreen pflagwhite pflagred famoil old1000 ~hot ~desert ~mountain ~snow pcoast ~faith
Iraq | 3 | mideast asia ~pcoast pflagred pflagwhite pflagblack ~pflaggreen plangar hot desert famoil old1000 ~war ~priver
Syria | 2 | mideast asia pmed pflaggreen pflagwhite pflagblack ~pflagred ~pflagstar plangar hot desert old1000 ~war
Jordan | 2 | mideast asia ~pcoast pflagblack pflagwhite pflaggreen pflagred pflagstar plangar famking hot desert ~old1900 ~pruin
Lebanon | 2 | mideast asia pmed pflagred pflagwhite pflaggreen plangar ~plangfr old1000 ~mountain ~food
the United Arab Emirates / UAE / the Emirates | 3 | mideast asia pflaggreen pflagwhite pflagblack pflagred plangar ~famking famoil hot desert ~modern ~old1900 ~plangen pcoast famtower money
Qatar | 2 | mideast asia ~pflagred pflagwhite plangar ~famking famoil hot desert ~famsoccer ~money ~old1900 ~ptiny pcoast
Kuwait | 1 | mideast asia pflaggreen pflagwhite pflagred pflagblack plangar ~famking famoil hot desert ~ptiny ~old1900 pcoast
Yemen | 1 | mideast asia pflagred pflagwhite pflagblack plangar hot desert ~famcoffee old1000 ~war ~mountain pcoast
Egypt | 5 | egypt mideast pmed ptexas p100m pflagred pflagwhite pflagblack ~pflagyellow plangar hot desert fampyramid famcanal old1000 ~famtemple ~pruin ~faith ~priver
South Africa | 4 | africa patlantic psouth ptexas pflagred pflagblue pflaggreen pflagyellow pflagblack pflagwhite plangen famgold panimals ~famwine ~famsoccer ~hot ~mountain
Nigeria | 3 | africa patlantic ptexas p100m pflaggreen pflagwhite plangen hot tropic ~famoil ~famsoccer ~famfilm ~music ~old1900
Kenya | 4 | africa ~psouth pflagblack pflagred pflaggreen pflagwhite plangen panimals ~hot ~famcoffee ~sport ~mountain ~old1900 ~tropic pcoast
Ethiopia | 3 | africa ptexas p100m pflaggreen pflagyellow pflagred pflagblue pflagstar ~pflagsun famcoffee old1000 ~mountain ~hot ~sport
Morocco | 3 | africa ~mideast patlantic pmed pflagred pflaggreen pflagstar plangar plangfr famking hot ~desert old1000 ~mountain ~food
Algeria | 2 | africa pmed ptexas pflaggreen pflagwhite pflagred pflagmoon pflagstar plangar plangfr hot desert ~famoil ~old1900
Tunisia | 1 | africa pmed pflagred pflagwhite pflagmoon pflagstar ~pflagsun plangar ~plangfr hot ~desert ~old1000 ~fambeach
Libya | 2 | africa pmed ptexas pflagred pflagblack pflaggreen pflagwhite pflagmoon pflagstar plangar hot desert famoil ~old1900
Ghana | 2 | africa patlantic pflagred pflagyellow pflaggreen pflagblack pflagstar plangen hot tropic ~famchoc ~famgold ~old1900 ~famsoccer
Madagascar | 3 | africa pisland psouth pflagwhite pflagred pflaggreen plangfr hot tropic panimals ~film ~forest ~old1900
Tanzania | 2 | africa psouth ptexas pflaggreen pflagyellow pflagblack pflagblue ~plangen panimals ~hot ~tropic ~mountain ~fambeach ~old1900 pcoast
Uganda | 1 | africa pflagblack pflagyellow pflagred plangen ~hot ~tropic ~panimals ~old1900 ~pflagwhite ~pflagsun
Rwanda | 1 | africa psouth pflagblue pflagyellow pflaggreen pflagsun ~plangen ~plangfr ~panimals ~mountain ~old1900
the Democratic Republic of the Congo / the Congo / DR Congo | 2 | africa ~pcoast ~psouth ptexas p100m pflagblue pflagred pflagyellow pflagstar plangfr hot tropic forest ~priver ~panimals ~old1900
Somalia | 2 | africa pcoast ~ptexas pflagblue pflagwhite pflagstar ~plangar hot ~desert ~old1900 ~sea
Sudan | 2 | africa pcoast ptexas pflagred pflagwhite pflagblack pflaggreen plangar hot desert ~fampyramid ~priver ~old1900 ~war
Zimbabwe | 1 | africa psouth pflaggreen pflagyellow pflagred pflagblack pflagwhite pflagstar plangen ~panimals ~old1900 ~hot ~pwaterfall
Senegal | 1 | africa patlantic pflaggreen pflagyellow pflagred pflagstar plangfr hot ~famsoccer ~old1900
Ivory Coast / Côte d'Ivoire | 1 | africa patlantic pflagorange pflagwhite pflaggreen plangfr hot tropic ~famchoc ~famcoffee ~famsoccer ~old1900
Namibia | 1 | africa patlantic psouth ptexas pflagblue pflagred pflaggreen pflagwhite pflagyellow pflagsun ~plangen desert hot ~panimals ~old1900 ~famgold
Botswana | 1 | africa psouth pflagblue pflagblack pflagwhite plangen famgold panimals ~desert ~hot ~old1900
Australia | 5 | aus ~pisland ~pcontinent ppacific psouth ptexas pflagblue pflagred pflagwhite pflagstar ~pflagcross plangen ~famking polymp fambeach panimals hot ~desert ~nature ~famwine ~sport
New Zealand | 4 | aus pisland ppacific psouth pdirname pflagblue pflagred pflagwhite pflagstar ~pflagcross plangen ~famking nature mountain ~snow ~famski ~film ~sport ~cold ~panimals
Fiji | 2 | pisland ppacific psouth pflagblue pflagred pflagwhite ~pflagcross plangen hot tropic fambeach sea -pmillion ~old1900 pswim
Papua New Guinea | 1 | ~aus pisland ppacific psouth pflagred pflagblack pflagyellow pflagwhite pflagstar ~plangen hot tropic forest ~panimals ~mountain ~old1900
Puerto Rico | 3 | us latin pcentral pisland patlantic ~pcountry pflagred pflagwhite pflagblue pflagstar plangsp plangen hot tropic fambeach ~music
@ place pstate one ~made us old1900 plangen pmillion s9
Alabama | 2 | psouthus pgulf ~patlantic hot ~sport ~space ~music ~ptornado
Alaska | 4 | pwest ppacific pbordcan ptexas precord cold snow mountain nature panimals forest ~famoil ~famseafood ~famgold ~night -pmillion
Arizona | 3 | pwest pbordmex hot desert ~famcowboy ~mountain
Arkansas | 2 | psouthus pmissis ~hot ~nature ~forest ~ptornado
California | 5 | pwest ppacific pbordmex pflagred pflagwhite pflagstar famfilm famtech famwine fambeach polymp ~famfruit ~famgold ~precord ~desert ~hot ~disney ~plangsp ~mountain
Colorado | 3 | pwest mountain famski snow ~cold ~fambeer ~nature ~famcowboy
Connecticut | 2 | pnortheast patlantic ~snow pcolony ~school ~money
Delaware | 2 | ~pnortheast ~psouthus patlantic ~ptiny ~pmillion pcolony
Florida | 5 | psouthus patlantic pgulf hot ~tropic fambeach famfruit space ~panimals ~pswim ~disney
Georgia | 3 | psouthus patlantic famfruit polymp ~hot ~music pcolony
Hawaii | 5 | pwest pisland ppacific hot tropic fambeach famfruit sea pswim nature ~famking ~music ~dances
Idaho | 2 | pwest pbordcan fampotato ~famfarm ~mountain ~famski ~nature
Illinois | 3 | pmidwest pmissis pgreatl ~famfarm ~flat
Indiana | 2 | pmidwest pgreatl ~famfarm ~flat ~sport
Iowa | 2 | pmidwest pmissis famfarm ~flat ~ptornado
Kansas | 3 | pmidwest famfarm flat ~famcowboy ~film ~book ptornado
Kentucky | 2 | psouthus ~pmidwest pmissis ~sport ~famgold ~music ~food
Louisiana | 3 | psouthus pgulf pmissis hot ~plangfr famcarnival music ~famseafood ~water ~food ~party
Maine | 3 | pnortheast patlantic pbordcan famseafood cold snow ~forest ~fammaple ~fampotato
Maryland | 2 | ~psouthus ~pnortheast patlantic pcolony famseafood
Massachusetts | 3 | pnortheast patlantic ~famseafood ~snow ~cold ~sport pcolony school
Michigan | 3 | pmidwest pgreatl pbordcan famcars cold snow
Minnesota | 2 | pmidwest pgreatl pmissis pbordcan cold snow ~water ~nature ~famfarm
Mississippi | 2 | psouthus pgulf pmissis hot ~music ~ptornado
Missouri | 2 | pmidwest pmissis ~polymp ~music ~ptornado
Montana | 2 | pwest pbordcan mountain snow cold famcowboy nature ~famski ~pmillion ~panimals
Nebraska | 2 | pmidwest famfarm flat ~famcowboy ~ptornado ~sport
Nevada | 3 | pwest desert hot famcasino ~famgold ~night
New Hampshire | 2 | pnortheast patlantic pdirname pbordcan snow cold ~mountain ~fammaple ~forest pcolony
New Jersey | 2 | pnortheast patlantic pdirname ~famcasino ~fambeach pcolony
New Mexico | 2 | pwest ~psouthus pbordmex pdirname desert hot ~plangsp ~famcowboy ~space ~mountain
New York | 5 | pnortheast patlantic pdirname pbordcan pgreatl polymp money ~snow ~cold ~music pcolony
North Carolina | 2 | psouthus patlantic pdirname ~sport pcolony ~mountain ~fambeach
North Dakota | 2 | pmidwest pdirname pbordcan cold snow famfarm flat ~famoil -pmillion
Ohio | 2 | pmidwest pgreatl ~famfarm ~sport ~music ~pbordcan
Oklahoma | 3 | psouthus ~pwest ~pmidwest famcowboy famoil ~famfarm ~flat ~hot ptornado
Oregon | 2 | pwest ppacific prain forest nature ~mountain ~fambeer
Pennsylvania | 3 | pnortheast ~pgreatl ~famchoc ~rule ~snow pcolony
Rhode Island | 2 | pnortheast patlantic ptiny ~pisland ~pmillion pcolony
South Carolina | 2 | psouthus patlantic pdirname ~hot pcolony fambeach ~war
South Dakota | 2 | pmidwest pdirname ~famcowboy ~cold ~snow -pmillion ~ptornado
Tennessee | 3 | psouthus pmissis music ~mountain
Texas | 5 | psouthus ~pwest pgulf pbordmex pflagred pflagwhite pflagblue pflagstar famcowboy famoil hot ~desert ~space ~plangsp ~sport ~food ~ptornado
Utah | 2 | pwest famski polymp mountain ~desert ~snow ~faith
Vermont | 2 | pnortheast pbordcan fammaple snow cold ~mountain ~famski ~famcheese ~forest -pmillion
Virginia | 2 | psouthus patlantic ~rule ~war pcolony
Washington | 3 | pwest ppacific pbordcan prain famfruit forest ~famtech ~famcoffee ~mountain ~nature
West Virginia | 2 | psouthus ~pnortheast pdirname mountain forest
Wisconsin | 3 | pmidwest pgreatl pmissis famcheese cold snow ~fambeer ~famfarm ~sport
Wyoming | 2 | pwest mountain cold snow famcowboy nature panimals ~famoil -pmillion
@ place pcity one made us plangen old1900 s9 ?pflagred ?pflagblue ?pflagwhite ?pflaggreen ?pflagyellow ?pflagblack ?pflagorange ?pflagstar ?pflagcross ?pflagsun ?pflagmoon
New York City / New York / NYC / the Big Apple / Manhattan | 5 | pnortheast patlantic pmillion ~pisland money ~precord ~famtower ~fambridge ~fashion ~music ~noise ~light ~film ~tv ~snow ~cold ~pmuseum
Los Angeles / LA | 5 | pwest ppacific pmillion famfilm polymp ~fambeach hot ~plangsp ~film ~tv
Chicago | 4 | pmidwest pgreatl pmillion cold snow ~famtower ~music ~sport
Houston | 2 | psouthus ~pgulf ~pcoast pmillion space famoil hot ~plangsp
San Francisco | 4 | pwest ppacific ~pmillion fambridge famtech ~cold ~film
Las Vegas / Vegas | 5 | pwest desert hot famcasino light noise night ~party ~love ~pmillion ~pfun ~film
Miami | 4 | psouthus patlantic hot ~tropic fambeach ~pmillion ~plangsp ~party ~pswim
Washington, D.C. / Washington / DC | 5 | ~psouthus ~pnortheast pcapital rule pmuseum ~pmillion ~old1900
Boston | 3 | pnortheast patlantic pstcap ~pmillion ~school ~famseafood ~sport ~cold ~snow
Seattle | 3 | pwest ppacific prain famcoffee famtech famtower ~pmillion ~music
New Orleans | 3 | psouthus pmissis ~pgulf pdirname famcarnival music ~party hot ~plangfr ~food
Philadelphia | 3 | pnortheast pmillion ~rule ~sport
Detroit | 3 | pmidwest ~pgreatl ~pbordcan famcars ~music ~pmillion
Nashville | 3 | psouthus pstcap music ~famcowboy ~pmillion
Memphis | 2 | psouthus pmissis music
Dallas | 3 | psouthus pmillion famcowboy ~famoil hot ~sport ~tv
Orlando | 3 | psouthus disney pfun hot ~tropic ~pmillion -film
San Diego | 3 | pwest ppacific ~pbordmex pmillion ~fambeach ~panimals ~hot
Atlanta | 3 | psouthus pstcap polymp ~pmillion ~hot ~music
Denver | 3 | pwest pstcap mountain ~snow ~famski ~pmillion
Phoenix, Arizona / Phoenix | 1 | pwest pstcap desert hot pmillion
Honolulu | 3 | pwest pisland ppacific pstcap hot tropic fambeach pswim ~sea
Salt Lake City | 2 | pwest pstcap polymp mountain ~famski ~snow ~faith ~desert
Austin | 2 | psouthus pstcap ~famtech ~pmillion hot ~famcowboy ~plangsp music
Anchorage | 1 | pwest ppacific cold snow ~mountain
Hollywood | 4 | pwest famfilm film ~tv ~pcity ~light
St. Louis / Saint Louis | 1 | pmidwest pmissis ~polymp ~sport ~pmillion
@ place pcity one made canada plangen old1900 s9 cold snow ?pflagred ?pflagblue ?pflagwhite ?pflaggreen ?pflagyellow ?pflagblack ?pflagorange ?pflagstar ?pflagcross ?pflagsun ?pflagmoon
Toronto | 3 | pgreatl famtower pmillion ~sport
Vancouver | 3 | ppacific polymp prain ~famski ~mountain ~pmillion -cold -snow ~snow
Montreal | 3 | plangfr ~pisland polymp pmillion ~old1900
Ottawa | 2 | pcapital ~plangfr ~pmillion rule
@ place pcity one made latin old1900 s9 ?pflagred ?pflagblue ?pflagwhite ?pflaggreen ?pflagyellow ?pflagblack ?pflagorange ?pflagstar ?pflagcross ?pflagsun ?pflagmoon
Mexico City | 4 | mexico pcapital pmillion polymp plangsp ~mountain ~fampyramid ~old1000 ~precord
Cancún / Cancun | 3 | mexico ~patlantic pcoast fambeach hot tropic plangsp ~party ~pswim -old1900 ~pmillion ~pcentral ~pgulf ~pfun
Rio de Janeiro / Rio | 4 | psam patlantic psouth plangpt famcarnival fambeach polymp famsoccer pmillion hot tropic ~music ~dances ~mountain
São Paulo / Sao Paulo | 2 | psam psouth plangpt pmillion ~famsoccer ~precord
Buenos Aires | 3 | psam pcapital ~pcoast psouth plangsp pmillion ~famsoccer ~dances ~music
Lima | 1 | psam pcapital ppacific psouth plangsp pmillion ~desert
Havana | 2 | pcentral pisland pcapital plangsp hot pmillion ~music ~old1900
Bogotá / Bogota | 1 | psam pcapital plangsp pmillion ~mountain ~famcoffee
@ place pcity one made europe old1900 s9 ?pflagred ?pflagblue ?pflagwhite ?pflaggreen ?pflagyellow ?pflagblack ?pflagorange ?pflagstar ?pflagcross ?pflagsun ?pflagmoon
London | 5 | uk pcapital ~pisland pmillion polymp famking prain pmuseum fambridge old1000 plangen ~famtower ~famsoccer ~money ~fashion ~rule ~music
Paris | 5 | fr pcapital pmillion polymp famtower love fashion pmuseum old1000 plangfr ~food ~light ~famwine
Rome | 5 | it pcapital pmillion polymp old1000 ~faith ~pruin ~pmuseum ~famsoccer ~love ~food ~hot
Berlin | 3 | de pcapital pmillion polymp plangde ~war ~fambeer ~pmuseum ~music
Madrid | 3 | es pcapital pmillion plangsp famsoccer famking ~pmuseum ~hot ~old1000
Barcelona | 3 | es pmed pmillion plangsp famsoccer polymp ~fambeach old1000 ~hot
Amsterdam | 3 | nl pcapital famcanal ~pmillion ~pmuseum polymp ~fambeer ~famcheese ~pcoast
Venice | 4 | it pcoast ~pmed famcanal ~fambridge famcarnival ~love old1000 water ~pisland ~sea
Florence | 3 | it pmuseum old1000 ~famwine ~fambridge ~pdome ~fashion
Milan | 3 | it fashion pmillion polymp famsoccer old1000 ~pdome ~music
Naples | 1 | it pmed ~pmillion old1000 ~famsoccer ~food ~pvolcano ~hot
Vienna | 3 | de pcapital pmillion plangde music ~old1000 ~famcoffee ~dances
Prague | 2 | russia pcapital pmillion fambeer famcastle ~fambridge old1000
Athens | 4 | greece pcapital ~pmed ~pmillion polymp old1000 ~famtemple ~myth ~hot ~pruin ~pcoast
Moscow | 4 | russia pcapital pmillion polymp cold snow ~old1000 ~rule
Saint Petersburg / St. Petersburg | 2 | russia ~patlantic pcoast pmillion pmuseum cold snow ~famcanal
Dublin | 3 | ie pcapital ~patlantic pcoast ~pmillion fambeer plangen prain old1000 ~music
Edinburgh | 2 | uk ~pcapital pcoast famcastle plangen prain old1000 ~cold
Lisbon | 2 | es pcapital patlantic plangpt old1000 ~pmillion ~fambridge
Brussels | 2 | nl pcapital plangfr ~famchoc ~fambeer pmillion ~old1000 ~rule
Geneva | 2 | de plangfr ~pbordfr ~famchoc ~money ~water ~rule
Zurich | 1 | de plangde money ~famchoc ~famski
Munich | 2 | de plangde fambeer polymp famsoccer pmillion ~famcars ~party
Stockholm | 2 | nordic pcapital pcoast ~pisland polymp ~pmillion cold ~snow
Copenhagen | 2 | nordic pcapital pcoast ~pmillion famking ~old1000
Oslo | 1 | nordic pcapital pcoast polymp famski cold snow ~old1000
Budapest | 1 | russia pcapital pmillion ~old1000 ~fambridge ~pswim
Warsaw | 1 | russia pcapital pmillion ~cold ~snow
Istanbul / Constantinople | 4 | mideast ~europe ~asia pcoast pmillion old1000 ~faith ~fambridge ~food
Liverpool | 2 | uk patlantic famsoccer music plangen ~pmillion
Manchester | 2 | uk famsoccer prain plangen ~music ~pmillion
Oxford | 2 | uk school plangen old1000 ~clever
Kyiv / Kiev | 1 | russia pcapital pmillion old1000 ~war ~faith ~pdome
@ place pcity one made asia old1900 s9 ?pflagred ?pflagblue ?pflagwhite ?pflaggreen ?pflagyellow ?pflagblack ?pflagorange ?pflagstar ?pflagcross ?pflagsun ?pflagmoon
Tokyo | 5 | japan pcapital pmillion polymp famtower ~precord ~famtech ~light ~pisland ~famtemple ~food pcoast ppacific
Kyoto | 3 | japan famtemple old1000 pmillion ~faith
Hiroshima | 2 | japan war pmillion pcoast
Beijing / Peking | 4 | china pcapital pmillion polymp old1000 rule ~cold ~snow
Shanghai | 3 | china ppacific pmillion ~famtower ~precord ~money
Hong Kong | 4 | china ppacific ~pisland pmillion ~money ~famtower ~light ~uk ~plangen
Seoul | 3 | pcapital pmillion polymp ~famtech ~music ~old1000 ~snow
Bangkok | 3 | pcapital pmillion famtemple famking hot tropic ~food ~pcoast
Mumbai / Bombay | 3 | india pcoast pmillion famfilm hot ~tropic ~money ~film
New Delhi / Delhi | 3 | india pcapital pmillion pdirname hot ~old1000 ~rule
Dubai | 4 | mideast pcoast plangar famtower hot desert pmillion ~money ~modern ~famgold ~famking ~fambeach ~light -old1900 ~old1900 ~pbuy
Jerusalem | 3 | mideast faith old1000 ~pcapital ~plangar ~hot ~pmillion
Mecca / Makkah | 3 | mideast plangar faith hot desert old1000 pmillion
Bethlehem | 2 | mideast faith christmas old1000 ~hot
Baghdad | 2 | mideast pcapital plangar pmillion old1000 hot desert ~war ~priver
Tehran | 1 | mideast pcapital pmillion ~mountain ~snow
Manila | 1 | pcapital ppacific pmillion ~plangen hot tropic
Kathmandu | 1 | ~india pcapital mountain old1000 ~famtemple ~pmillion
Hanoi | 1 | pcapital pmillion old1000 hot ~tropic ~war
@ place pcity one made africa old1900 s9 ?pflagred ?pflagblue ?pflagwhite ?pflaggreen ?pflagyellow ?pflagblack ?pflagorange ?pflagstar ?pflagcross ?pflagsun ?pflagmoon
Cairo | 4 | egypt mideast pcapital pmillion plangar hot desert old1000 fampyramid ~priver
Alexandria | 1 | egypt mideast pmed pmillion plangar old1000 ~hot
Cape Town | 3 | patlantic psouth pmillion ~plangen ~mountain ~fambeach ~famwine
Johannesburg | 1 | psouth pmillion famgold ~plangen
Nairobi | 1 | pcapital pmillion plangen psouth ~panimals
Marrakech / Marrakesh | 2 | plangar hot ~desert ~old1000 ~pmillion ~pbuy ~mountain
Casablanca, Morocco / Casablanca | 2 | patlantic plangar ~plangfr film pmillion ~hot
Timbuktu | 2 | desert hot old1000 ~myth
Lagos | 1 | patlantic pmillion plangen hot tropic
@ place pcity one made aus plangen old1900 s9 psouth ?pflagred ?pflagblue ?pflagwhite ?pflaggreen ?pflagyellow ?pflagblack ?pflagorange ?pflagstar ?pflagcross ?pflagsun ?pflagmoon
Sydney | 4 | ppacific pmillion polymp fambeach fambridge ~hot ~music
Melbourne | 2 | pcoast pmillion polymp ~sport
Auckland | 1 | pisland ppacific pmillion ~pvolcano ~sport
@ place one made
the Eiffel Tower | 5 | fr ptower ptall metal s8 old1900 pinside ~brown ~gray ~light ~point ~deco ~love ~electric plangfr
the Statue of Liberty / Lady Liberty | 5 | us pnortheast pstatue pisland s7-8 green metal face old1900 ~pinside ~woman ~light ~film ~sea ~rule plangen
Big Ben | 5 | uk ptower stone s7 old1900 measure noise ~gold ~brown ~rule ~music plangen
the Tower of London | 3 | uk ppalace stone gray s8 ~old1000 old1900 ~crime ~war ~rule ~scary ~pmuseum ~famking ~gold ~ptower plangen
Tower Bridge | 3 | uk pbridge stone metal s8 old1900 opens travel water ~ptower ~blue ~gray plangen
Buckingham Palace | 4 | uk ppalace phome famking rule stone s8 old1900 ~gold ~white ~gray plangen
Westminster Abbey | 2 | uk pbuilding pinside faith stone s8 ~old1000 old1900 ~famking ~party ~gray plangen
Stonehenge | 4 | uk pruin stone gray round s7 old1000 ~myth ~magic ~faith ~measure ~nature plangen
Edinburgh Castle | 2 | uk ppalace stone gray s8 old1000 ~mountain ~war plangen
the London Eye | 3 | uk round wheels metal glass white s8 modern pinside pfun electric ~moves plangen
the Colosseum | 5 | it pruin stone brown round s8 old1000 ~sport ~war ~film ~pbuilding ~danger pinside
the Leaning Tower of Pisa / the Tower of Pisa | 5 | it ptower stone white s7 pinside ~old1000 old1900 ~round
St. Peter's Basilica / Saint Peter's | 2 | it pbuilding pinside faith pdome stone s8 old1900 ~gold ~deco
the Sistine Chapel | 2 | it pbuilding pinside faith pmuseum old1900 ~colorful ~deco s7
the Trevi Fountain | 3 | it pstatue water wet stone white deco old1900 s6 ~money ~love
the Louvre | 4 | fr pmuseum pbuilding pinside glass ~fampyramid old1900 s8 ~ppalace ~old1000 ~deco plangfr
Notre-Dame / Notre-Dame Cathedral | 4 | fr pbuilding pinside faith stone gray s8 ~old1000 old1900 ~book ~disney ~ptower plangfr
the Arc de Triomphe | 3 | fr pstatue stone s7 old1900 ~war ~white ~gray ~street plangfr
the Palace of Versailles / Versailles | 3 | fr ppalace gold s8 old1900 ~glass ~ppark ~garden ~phome ~deco ~rule plangfr
Mont-Saint-Michel | 2 | fr pisland faith stone s8 old1000 sea ~water ~gray ~ppalace plangfr
Neuschwanstein Castle | 3 | de ppalace white s8 old1900 mountain ~disney ~tale ~stone plangde
the Brandenburg Gate | 2 | de pstatue stone s7 old1900 ~war ~street plangde
the Berlin Wall | 3 | de pwall stone gray long war ~pruin ~rule ~colorful s7-9 plangde
the Acropolis / the Parthenon | 4 | greece pruin stone white s8 old1000 ~mountain ~myth ~faith
the Sagrada Família / Sagrada Familia | 3 | es pbuilding pinside faith stone s8 old1900 ~ptower ~colorful ~point plangsp
the Alhambra | 2 | es ppalace stone s8 ~old1000 old1900 ~red ~garden plangsp
the Kremlin | 3 | russia ppalace rule red s8 ~old1000 old1900 ~gold ~pwall stone
St. Basil's Cathedral / Saint Basil's | 3 | russia pbuilding pinside faith pdome colorful red stone s8 old1900
the Great Wall of China / the Great Wall | 5 | china pwall stone long precord s9 old1000 war ~mountain ~gray
the Forbidden City | 3 | china ppalace rule red s8 old1900 ~gold ~pmuseum ~famking
the Terracotta Army / the Terracotta Warriors | 2 | china pstatue stone brown face war old1000 s8 ~punder
the Taj Mahal | 5 | india pbuilding pinside pdome stone white love s8 old1900 ~faith ~deco
the Golden Temple | 1 | india pbuilding pinside faith gold shiny s7 old1900 ~water
Angkor Wat | 3 | asia pbuilding pinside faith pruin stone s8 old1900 ~old1000 ~tropic
Petra | 3 | mideast pruin stone red pink s8 old1000 desert hot ~film ~mountain plangar
the Pyramids of Giza / the Great Pyramid / the pyramids | 5 | egypt fampyramid stone point desert hot s8 old1000 brown ~yellow ~pruin ~precord ~faith plangar
the Great Sphinx / the Sphinx | 3 | egypt pstatue stone face desert hot s7-8 old1000 brown ~yellow ~myth ~pruin plangar
Machu Picchu | 4 | latin psam psouth pruin stone mountain s8 old1900 ~green ~old1000 plangsp
Christ the Redeemer | 4 | latin psam psouth pstatue face stone white mountain faith s7 plangpt
Chichen Itza | 3 | mexico fampyramid pruin stone s8 old1000 hot ~tropic ~point plangsp
the Sydney Opera House | 4 | aus psouth pbuilding pinside white music s8 ~sea ~water ~pcoast plangen
Mount Rushmore | 4 | us pmidwest pstatue face stone gray mountain s8 ~rule plangen
the Golden Gate Bridge | 5 | us pwest pbridge red orange metal long s8 travel water ~film plangen ~pcoast
the Brooklyn Bridge | 3 | us pnortheast pbridge stone metal long s8 old1900 travel water ~gray ~brown plangen
the Empire State Building | 5 | us pnortheast ptower pbuilding pinside ptall s8 film ~stone ~metal ~glass ~gray ~light plangen
the White House | 5 | us ~psouthus pbuilding phome rule white stone s7 old1900 plangen
the U.S. Capitol / the Capitol | 3 | us ~psouthus pbuilding pinside pdome rule white stone s8 old1900 plangen
the Pentagon | 3 | us ~psouthus pbuilding pinside war ~rule stone gray s8 plangen
the Lincoln Memorial | 2 | us ~psouthus pstatue face stone white s7 ~rule ~pbuilding ~pinside plangen
the Washington Monument | 3 | us ~psouthus pstatue ~ptower stone white point long s8 old1900 ~rule plangen
the Hollywood Sign | 4 | us pwest famfilm film white s7 ~mountain ~read ~metal plangen
Times Square | 4 | us pnortheast light screen noise electric colorful street s8 ~party ~tv ~pbuy ~old1900 ~night ~pfun plangen
Central Park | 3 | us pnortheast ppark garden green s9 old1900 pfun ~nature ~film plangen
Alcatraz | 3 | us pwest pisland crime pbuilding pinside stone s8 old1900 ~scary ~film ~sea ~water plangen
the Space Needle | 2 | us pwest ptower metal white s8 pinside ~point plangen
the Gateway Arch | 2 | us pmidwest pstatue metal shiny gold pmissis s8 plangen
Disneyland | 5 | us pwest disney pfun liked ~kids ~ppalace ~magic s9 ~music ~film plangen
Walt Disney World / Disney World | 5 | us psouthus disney pfun liked ~kids ~ppalace ~magic hot s9 ~music ~film plangen
the Las Vegas Strip / the Strip | 3 | us pwest famcasino light noise night street hot desert s9 ~party ~pfun ~electric plangen
Graceland | 3 | us psouthus music phome pbuilding pmuseum s7 white plangen
the Alamo | 3 | us psouthus war pbuilding pinside stone s7 old1900 ~pruin ~hot plangen
Pearl Harbor | 3 | us pwest ~pisland war sea water pcoast old1900 ~film s9 plangen
Ellis Island | 1 | us pnortheast pisland pbuilding pinside pmuseum old1900 ~sea s8 plangen
Wall Street | 2 | us pnortheast money street old1900 s8 plangen
Route 66 | 2 | us ~pwest ~pmidwest travel long street s9 ~music plangen
the Kennedy Space Center / Cape Canaveral | 2 | us psouthus space science pcoast hot ~fly s9 plangen
Area 51 | 3 | us pwest desert ~space ~myth ~scary ~fly s9 plangen
Fort Knox | 2 | us psouthus money famgold pbuilding stone ~war s8 plangen
Harvard University / Harvard | 2 | us pnortheast school pbuilding pinside old1900 ~clever ~stone s8 plangen
Wembley Stadium / Wembley | 2 | uk famsoccer sport noise s8 pinside ~pbuilding ~music plangen
Abbey Road | 1 | uk music street old1900 s8 plangen
10 Downing Street / Number 10 | 1 | uk rule pbuilding pinside phome black street old1900 s7 plangen
the CN Tower | 3 | canada ptower ptall stone gray pinside s8 ~modern ~point plangen
the Burj Khalifa | 4 | mideast ptower pbuilding pinside ptall precord glass metal shiny modern hot desert s8 ~gold ~gray ~point plangar
the Petronas Towers | 2 | asia ptower pbuilding pinside ptall glass metal shiny s8 hot ~gold ~pbridge modern
Tokyo Tower | 2 | japan ptower ptall metal red white s8 pinside ~orange
the Suez Canal | 3 | egypt famcanal travel water long old1900 desert s9 ~sea plangar
the Panama Canal | 3 | latin pcentral famcanal travel water long s9 ~sea plangsp
the Hoover Dam | 2 | us pwest stone gray water electric s8 ~desert plangen
the Western Wall / the Wailing Wall | 1 | mideast pwall faith stone old1000 s7 ~plangar
Hagia Sophia | 2 | mideast ~europe pbuilding pinside faith pdome stone old1000 s8 ~pmuseum
Pompeii | 2 | it pruin ~pcity stone old1000 ~pvolcano ~scary ~hot s9
@ place one -made nature old1000 s9
Mount Everest / Everest | 5 | asia ~china ~india pmount snow cold precord ptall danger white point ~sky
Mount Fuji / Fuji | 3 | japan pvolcano snow ptall point ~white -danger ~danger ~round ~faith ~hot
Mount Kilimanjaro / Kilimanjaro | 3 | africa pvolcano psouth ptall ~snow ~precord -danger -hot
the Matterhorn | 2 | de ~it pmount snow cold ptall point ~famski white plangde
Mount Olympus / Olympus | 2 | greece pmount ptall myth ~faith ~snow
Mount Vesuvius / Vesuvius | 2 | it pvolcano ptall ~scary
Mount St. Helens | 1 | us pwest pvolcano ptall ~snow ~forest plangen
Uluru / Ayers Rock | 3 | aus psouth stone red orange desert hot ptall ~pmount ~faith plangen
the Alps | 4 | europe ~de ~fr ~it pmount snow cold famski ptall long
the Rocky Mountains / the Rockies | 3 | us canada pwest pmount snow ~cold ~famski ptall long ~forest ~panimals plangen
the Himalayas | 3 | asia ~india ~china pmount snow cold ptall precord long ~danger
the Andes | 2 | latin psam ~psouth pmount ~snow ~cold ptall long ~precord
the Grand Canyon | 5 | us pwest red orange brown stone desert ~hot ~priver ~precord ~danger plangen
Niagara Falls | 4 | us canada pnortheast pwaterfall ~pbordcan ~pgreatl white ~blue ~love ~pcity plangen
Victoria Falls | 2 | africa psouth pwaterfall ~precord white ~tropic
Angel Falls | 1 | latin psam pwaterfall precord ptall tropic forest
Yellowstone / Yellowstone National Park | 4 | us pwest ppark panimals forest ~pvolcano ~hot ~water ~smell ~mountain ~snow plangen
the Amazon River / the Amazon | 4 | latin psam priver ~precord tropic forest panimals ~danger ~psouth brown ~travel
the Amazon rainforest / the Amazon jungle | 3 | latin psam forest tropic hot panimals precord green prain ~psouth ~wet ~danger ~noise ~ptexas
the Nile | 4 | egypt africa priver precord ~hot ~blue ~travel ~desert plangar
the Mississippi River / the Mississippi | 3 | us priver pmissis ~psouthus ~pmidwest ~brown ~travel ~music plangen
the Thames | 2 | uk priver ~travel s8-9 plangen
the Danube | 1 | europe ~de ~russia priver ~music ~blue
the Ganges | 1 | india priver faith ~hot
the Yangtze | 1 | china priver ~precord
the Rio Grande | 1 | us mexico psouthus ~pbordmex priver ~desert ~hot plangen plangsp
Loch Ness | 3 | uk pwaters myth ~scary ~cold ~black ~monster ~pswim plangen
the Great Lakes | 2 | us canada pmidwest pgreatl pwaters ~pbordcan ~cold ~snow ~precord blue pswim plangen
the Dead Sea | 3 | mideast pwaters ~psea hot desert pswim ~health ~faith ~precord
the Red Sea | 2 | mideast ~africa ~egypt psea hot ~faith ~blue pswim
the Mediterranean Sea / the Mediterranean | 3 | europe ~africa ~mideast psea blue ~pmed ~hot fambeach pswim ptexas
the Caribbean Sea / the Caribbean | 3 | latin pcentral psea blue hot tropic fambeach pswim ~pisland ptexas ~film
the Atlantic Ocean / the Atlantic | 4 | psea ~patlantic blue ~cold ~psouth ptexas ~precord ~panimals pswim ~europe ~us ~africa ~latin ~film
the Pacific Ocean / the Pacific | 4 | psea ~ppacific blue precord ~psouth ptexas ~panimals pswim ~us ~asia ~japan ~aus ~latin
the Indian Ocean | 2 | psea blue ~hot ~psouth ptexas pswim india ~africa ~aus ~asia
the Arctic Ocean | 1 | psea cold snow ~white ptexas
the Sahara / the Sahara Desert | 4 | africa desert hot yellow ~orange ~precord ptexas ~danger
the Gobi Desert / the Gobi | 1 | asia ~china desert ~cold ~hot ptexas ~yellow
Death Valley | 3 | us pwest desert hot ~precord ~danger plangen
the Great Barrier Reef | 3 | aus psouth sea water pswim panimals colorful precord ~alive ~tropic ~blue plangen
the Galápagos Islands / the Galapagos | 3 | latin psam pisland ppacific ~psouth panimals sea ~science ~hot
Greenland | 3 | ~nordic ~canada pisland patlantic ~pcountry precord cold snow white ptexas ~pflagred ~pflagwhite ~pflagsun ~panimals
Easter Island / Rapa Nui | 3 | ~latin pisland ppacific psouth stone face ~pstatue ~sea ~pruin
Siberia | 2 | russia asia cold snow ptexas forest ~panimals
Sicily | 2 | it pisland pmed ~hot ~pvolcano ~fambeach ~food
Bali | 3 | asia pisland psouth hot tropic fambeach famtemple pswim
Tahiti | 1 | pisland ppacific psouth hot tropic fambeach ~plangfr pswim ~sea
Bermuda | 1 | pisland patlantic ~hot fambeach ~uk plangen pswim
the Bermuda Triangle | 3 | patlantic ~psea sea water myth scary ~danger ~pcentral
the Arctic | 3 | cold snow white ~nordic ~canada ~russia ~sea ~panimals ~night ptexas
Antarctica | 4 | pcontinent psouth cold snow white ~panimals ~science -nature ~nature ~precord
the North Pole | 5 | cold snow white christmas winter ~night ~sea ~precord ~nordic ~canada ~russia
the South Pole | 3 | psouth cold snow white ~science ~precord
Africa | 4 | africa pcontinent p100m hot ~desert ~tropic panimals ~plangar ~plangfr ~plangen ~psouth -nature ~nature
Asia | 3 | asia pcontinent p100m precord ~cold ~hot ~mountain -nature ~nature
Europe | 4 | europe pcontinent p100m ~cold -nature ~nature
North America | 3 | us canada mexico pcontinent p100m plangen plangsp ~plangfr ~patlantic ~ppacific ~cold -nature ~nature ~latin
South America | 3 | latin psam pcontinent p100m psouth plangsp plangpt ~tropic ~patlantic ~ppacific ~mountain -nature ~nature
@ place made pbuilding pinside old1900
a school | 5 | s7-8 school kids office ~daily ~noise ~street ~old1000
a university / a college | 4 | s8 school ~old1000 ~clever ~sport ~party ~phome
a library | 4 | s7 school read ~holds ~paper old1000 ~office
a hospital | 4 | s7-8 health electric ~white ~phome ~danger
a museum | 4 | s7-8 pmuseum ~school ~deco ~science ~pfun
an aquarium | 3 | s7 panimals pfun water glass ~sea ~blue ~kids ~liked
a barn | 3 | s7 farm wood red panimals smell old1000 ~brown ~holds
a movie theater / a cinema | 4 | s7 pfun film screen ~night ~noise electric ~old1900
a theater | 3 | s7 pfun old1000 ~music ~party ~street
a gym | 3 | s7 sport health ~metal ~daily ~noise
an airport | 4 | s8 travel noise electric ~fly ~sky -old1900
a train station | 3 | s7 travel noise ~daily ~street
a lighthouse | 5 | s7 ptower light sea pcoast ~electric white ~red ~stripes ~round ~water ~old1000 ~night
a castle | 5 | s8 ppalace stone gray old1000 war ~tale ~famking ~rule ~magic ~phome ~ptower ~pwall ~disney
a palace | 3 | s8 ppalace phome rule old1000 ~famking ~gold ~deco
a church | 4 | s7-8 faith old1000 ~ptower ~stone ~noise ~christmas ~street ~party ~music
a mosque | 3 | s7-8 faith pdome old1000 ~ptower ~mideast
a temple | 3 | s7 faith old1000 ~asia ~stone ~gold
a haunted house | 3 | s7 scary halloween ~night ~magic ~phome ~madeup
a factory | 3 | s8 noise electric ~smell ~metal ~engine gray
an office | 3 | s7 office ~daily ~electric ~screen ~paper ~street ~ptower ~money ~glass
a windmill | 3 | s7 ~nl ~farm ~wood ~stone ~moves ~old1000 ~noise ~pinside ~electric
a hotel | 4 | s8 ~phome ~street ~old1000 ~electric ~money ~peat ~pswim ~party ~night
a restaurant | 4 | s6-7 peat food street ~old1000 ~smell ~liked ~pbuy
a coffee shop / a café / a cafe | 3 | s6 peat pbuy food smell street ~hot ~daily famcoffee
a bakery | 3 | s6 pbuy food smell street old1000 ~peat ~hot
a bar / a pub | 3 | s6 peat street old1000 ~party ~night ~noise ~pbuy ~pfun
a supermarket / a grocery store | 4 | s7-8 pbuy food electric ~daily ~street -old1900
a shopping mall / a mall | 4 | s8 pbuy ~pfun ~fashion electric ~glass -old1900 ~peat ~noise ~liked
a toy store | 3 | s6 pbuy kids colorful street ~liked
a pharmacy / a drugstore | 3 | s6 pbuy health street ~old1000
a bank | 3 | s6-7 money street ~old1000 ~crime ~stone
a post office | 3 | s6-7 talk street ~paper ~pbuy
a police station | 3 | s7 crime street ~blue
a fire station / a firehouse | 3 | s7 red street ~engine ~noise ~hot ~danger
a prison / a jail | 3 | s8 crime old1000 ~stone ~metal gray ~scary ~pwall
a house | 5 | s7 phome daily street old1000 ~wood ~stone ~glass ~opens ~holds ~liked ~garden
an apartment building | 3 | s7-8 phome street ~daily ~stone ~glass ~ptower
a skyscraper | 4 | s8 ptower glass metal electric street gray ~ptall ~shiny ~old1900
a log cabin / a cabin | 3 | s6-7 phome wood brown forest ~snow ~mountain ~old1000
a stadium | 4 | s8 sport pfun noise old1000 ~round ~music ~light -pinside ~pinside
a bowling alley | 1 | s7 sport pfun noise ~electric
@ place made old1900
a farm | 4 | s8 panimals smell phome food ~noise old1000 ~nature ~green ~pinside
a zoo | 4 | s8 panimals pfun kids liked ~noise ~smell ~ppark ~garden
a park | 4 | s8 ppark garden green pfun ~nature ~street ~liked
a playground | 4 | s7 pfun kids garden ~ppark colorful ~metal ~plastic ~sport liked ~old1900
an amusement park / a theme park | 4 | s8 pfun noise liked ~kids electric ~fast ~scary ~wheels -old1900 ~old1900 ~summer ~light ~peat ~party
a circus | 3 | s7 pfun cloth colorful noise pinside ~funny ~kids ~panimals ~old1000
a swimming pool / a pool | 4 | s5-7 pswim water wet sport summer blue pfun ~clear ~cold ~garden
a bus stop | 3 | s4-5 travel street ~daily ~metal ~glass ~sit
a harbor / a port | 3 | s8 travel sea water pcoast old1000 ~noise ~smell
a gas station | 3 | s6-7 travel street smell pbuy ~electric ~danger ~old1900 ~peat
a parking lot / a car park | 3 | s7-8 street flat gray ~travel -old1900 ~daily
a highway / a road | 4 | s9 travel long street gray old1000 daily ~flat ~noise ~black
a tunnel | 3 | s7-8 travel punder long ~stone pinside old1000
a bridge | 3 | s7-8 pbridge travel long old1000 ~water ~stone ~metal ~wood
a subway / a subway station | 3 | s8 travel punder pinside noise electric ~daily ~street
an igloo | 4 | s5 phome snow cold white round winter pinside ~canada ~old1000
a tent | 4 | s4-5 cloth pinside ~phome ~nature ~forest ~garden ~summer ~old1000 ~point ~night ~hand
a treehouse | 3 | s5-6 wood brown kids pfun pinside ~garden ~forest ~phome
a tipi / a teepee | 2 | s5 phome cloth point pinside old1000 ~us ~nature ~brown
a market | 3 | s7-8 pbuy food street old1000 ~noise ~smell ~colorful ~pinside
a cemetery / a graveyard | 3 | s8 stone old1000 ~scary halloween ~night ~faith ~garden
a dungeon | 3 | s6-7 punder stone pinside old1000 scary ~crime ~cold ~ppalace ~game ~tale
a garden | 3 | s6-7 ppark garden green colorful old1000 ~deco ~nature ~home ~liked
a classroom | 3 | s6 proom school office kids ~daily ~write
a kitchen | 2 | s6 proom home daily food old1000 ~smell ~hot ~electric ~water
a bathroom | 2 | s5 proom home daily clean ~water ~wet ~white
a bedroom | 2 | s5-6 proom home daily night old1000
an attic | 2 | s5-6 proom ~home ~holds ~scary ~wood
a basement / a cellar | 2 | s6 proom punder ~home ~holds ~scary ~cold ~old1000
a garage | 3 | s5-6 pinside ~proom ~pbuilding ~home holds opens ~travel ~street ~noise
a village | 3 | s8 ~pcity phome old1000 ~farm ~nature ~street ~pinside
a campground / a campsite | 2 | s8 nature forest summer ~pfun ~hot ~night ~garden
a golf course | 3 | s8-9 sport green garden ~ppark ~flat ~money ~pfun
a laboratory / a lab | 2 | s6 science pinside electric glass ~proom ~pbuilding ~danger
a ski resort | 2 | s9 famski snow cold winter mountain sport pfun -old1900
a water park | 1 | s8 pswim pfun water wet kids summer liked -old1900
a mine | 2 | s8 punder pinside stone danger ~famgold ~metal old1000
a stable | 2 | s6-7 farm panimals wood smell pbuilding pinside old1000 ~brown -red ~sport
@ place -made nature old1000 old1900
a beach | 5 | s8 pswim sea water summer hot yellow pfun liked pcoast ~wet
a cave | 4 | s7-9 punder pinside stone ~mountain ~cold ~wet ~scary ~danger ~panimals
a forest / the woods | 4 | s9 green ~brown panimals ~tale ~scary
a jungle / a rainforest | 3 | s9 tropic hot green panimals prain ~wet ~danger ~noise ~forest
a desert | 4 | s9 desert hot yellow ~danger
a mountain | 4 | s9 pmount ptall stone ~snow ~cold ~point
a volcano | 4 | s9 pvolcano ptall stone ~red ~point ~scary
an island / a desert island | 4 | s9 pisland sea water ~hot ~tropic ~fambeach ~liked
a river | 4 | s9 priver ~pswim ~moves ~blue ~travel ~panimals
a lake | 4 | s8-9 pwaters pswim ~blue ~cold ~panimals
a pond | 2 | s6-7 pwaters ~garden ~ppark ~panimals ~green ~pswim
a waterfall | 3 | s8 pwaterfall ~mountain ~white ~forest
a swamp | 3 | s9 wet water green ~brown ~smell panimals ~danger ~scary
the ocean / the sea | 4 | s9 psea blue pswim panimals ~cold ~danger
@ place one madeup ?touch ?made
Atlantis | 4 | myth sea water pisland pcity ~greece ~magic ~disney ~book ~punder ~pruin ~old1000 s9
El Dorado | 3 | myth latin psam gold shiny money pcity ~film ~old1000 s9
Camelot | 3 | myth uk ppalace famking magic book ~film war ~rule ~pcity ~old1000 ~phome s8
Hogwarts | 5 | book film school magic ppalace uk modern ~kids ~mountain ~scary ~phome s8
Narnia | 3 | book film magic snow winter ~uk ~pcountry kids ~panimals ~forest ~war s9
Neverland | 3 | book film disney kids magic pisland fly ~sea ~outlaw s9
the Land of Oz / Oz / the Emerald City | 3 | book film magic green ~pcountry ~colorful ~us ~old1900 ~pcity s9 ~ptornado
Wonderland | 3 | book ~film ~disney magic uk ~funny ~colorful ~punder ~kids s9
Middle-earth / Middle Earth | 3 | book film magic war ~mountain ~monster ~uk s9
Gotham City / Gotham | 3 | comic film tv crime pcity us ~night ~scary s9
Bikini Bottom | 3 | tv comic sea water ~punder funny modern kids pcity ~film s9
Asgard | 2 | myth nordic ~comic ~film ~faith magic ~sky ~ppalace gold ~old1000 s9
Wakanda | 3 | comic film africa ~pcountry modern ~science ~disney ~tropic s9
Shangri-La | 1 | book ~myth mountain ~asia ~faith ~magic ~snow s9
` };
  (typeof module === 'object' && module.exports ? module.exports = P : (window.__genie = window.__genie || []).push(P));
})();
