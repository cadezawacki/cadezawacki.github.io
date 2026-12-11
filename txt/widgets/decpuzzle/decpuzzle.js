/* December Puzzle Decoder — reads messages written with the December puzzle's
 * paper cipher wheel, for Cade.txt.
 *
 * The wheel: an outer ring of 26 hand-drawn symbols (fixed) around an inner ring
 * of the letters A–Z (it turns). A pointer notch sits above the eye. Turn the
 * inner ring so a letter sits under the eye, and every symbol reads as the
 * letter beside it: a plain rotation, so the whole wheel is set by that one
 * "key" letter. With the key K, symbol i (counted clockwise from the eye) reads
 * as letter (i + K) mod 26.
 *
 * Tap the symbols in on the custom keyboard (wheel order), with a space between
 * words. Set the key if you know it; otherwise Auto tries all 26 settings and
 * ranks them by how English the result looks (letter trigrams + dictionary
 * words), and offers the best. A "Reads as" line re-spaces words a strip broke
 * across a line. Several messages (one per clue) are kept in Cade.store
 * (cade-decpuzzle). Not a game panel: the editor stays usable beside it; keys
 * typed while the panel has focus edit the message (Backspace, Space, Enter,
 * arrows, Ctrl+Z).
 *
 * The English statistics (trigram levels, unigram counts, frequency-ranked
 * word list) are copied from Decode Lab's generated data (decodelab-data.js,
 * "en": aggregate frequencies from public-domain novels), trimmed to what this
 * scorer needs, plus a short list of modern / puzzle words. */
(function () {
  'use strict';

  // ================= engine (pure: no DOM — unit-checked in node) =================
  var ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var N = 26;
  var AUTO = -1;

  // The outer ring, clockwise from the eye (which sits under the pointer).
  var SYMS = [
    { id: 'eye', name: 'Eye' },
    { id: 'star', name: 'Star' },
    { id: 'heart', name: 'Heart' },
    { id: 'triangle', name: 'Triangle' },
    { id: 'hash', name: 'Hash #' },
    { id: 'zigzag', name: 'Zigzag' },
    { id: 'gem', name: 'House with a line' },
    { id: 'hexagon', name: 'Hexagon' },
    { id: 'bang', name: 'Exclamation !' },
    { id: 'spiral', name: 'Big spiral' },
    { id: 'plus', name: 'Plus +' },
    { id: 'splitbox', name: 'Box with a line' },
    { id: 'dash', name: 'Dash −' },
    { id: 'dots', name: 'Five dots' },
    { id: 'circleline', name: 'Circle with a line' },
    { id: 'curl', name: 'Small spiral (6)' },
    { id: 'square', name: 'Square' },
    { id: 'asterisk', name: 'Asterisk *' },
    { id: 'lens', name: 'Lens with a line' },
    { id: 'splat', name: 'Splat' },
    { id: 'circle', name: 'Circle' },
    { id: 'pyramid', name: 'Pyramid' },
    { id: 'caret', name: 'Caret ^' },
    { id: 'house', name: 'House' },
    { id: 'star6', name: 'Six-point star' },
    { id: 'waves', name: 'Waves' }
  ];

  // English statistics (see the header): unigram counts per 100k letters, the
  // expected trigram level of English vs random letters, trigram levels
  // ([first level, then one run of a–z triples per level: -log10 p × 20]), and
  // a frequency-ranked word list.
  var EN = {
    uni: [8142,1563,2280,4530,12339,2146,2062,6473,6910,147,863,4033,2663,6921,7676,1603,110,5589,6230,9087,2885,925,2522,137,2104,59],
    exp: { t3: 66.13, rnd: 101.68 },
    t3: [34,"the","","","","","","and","","","ing","","her","tha","hat","ere","hisyouethnth","wasentthidthfor","intithver","allothtthhesterwit","shenotghtsthesteanoftrea","fthomehenedtatiioneareveoulhadersavehinast","onendtouroutuldrthhewbuthemontess","resedaightinhimsanstoheahoumantanhanattetoathhavainertncengtoredin","tiontoeraeofedindswhetedstadtohedateewawhiillranthoeinsinounesahec","nditotortredeenerisofnowousughndeishwhaareistdaneatanttofythell","comninwerretngaeasshaaidehahelecocouundougstesaiindhehbleineinaerychandamenowneadrinconovestrsee","onsartsomefodonardassookeseesofroiveemaeliedohthustderstishoewhromleahetkinememetroudhelinminoseehenteidette","hepnedheiheyperselichhicitinangthhaltwalesnestleittttoenoendurendwameasaasieneitwtureshtenins","ntitismorwhosonngsanymeaeniedhloowaytimtonndhimednoerohebonguchwouakedbeletancecausehefledissngesedoldtittomectlthealdeaonandoisapreesiewi","itsssivensweiseutttraencngilonoodrierewlithowbeekedtootohsiteberstknoyanlanemoelfdittalproabliteerhtobacedowngoettutionolltwor","ofadisnhesnorsedhiofhosteittorerwharatsllyihamesyinobessewillliratensreetyocantosmthspemedssoginshiaysrtotreadelloordashnstrecremchieyoreithrhasireeweataowe","enaageikenghabosendenewolowntaitadrealipartbeeisrenoraganbetangcheedwritseanatoinedbnhiuthllefulileedemonetinerbouurniedlikgreheelladwiuntplatelaleanimisackicededdidswhthtappdofnitokewineir","dhasaydsowarftesethapdwhlasnlyheogtohegansehiwelurstsonofermtwoagainhgetofffinedmoriplepongaitaisidincttlopentsdespostilisitwhneavedelotatquiowaepaelarisatwicaondscoelyonierforsomaaseimadstvesnevtictwerofdayger","nglormeetnwhnewinkadarsassarnetlysatofmndmrowlyabeacesaloitysbepentchottarrppedaseleytoholtowupoowieyeanabeftoaanossheeminictissttoltasaneeproonyesemindldarerbienifenalgoomadmusehorsotwitsarriaireepsaldsh","rdsutoaftiwaeonsisetaonlebuhilesuoorsurarsesptshsesdaldfodatiscserfhiedsteaceansinttrherondsautantlmeicalrepiesnigngwtstlacrtairsnetralcarpeatnolatghiyofketickomtdbyasosucfirnyoachtakefiligberndbmarawaercrelmysvinwanarioncldnlenidiceinsooleswipinlytenhsmaisohorequfaceedddeedffoustt","iousasrhaquellseacnselararkdyotoperngotmosiamtarhosorrararefliegraechominonesworndouactadboomtesnnehitrdeedubyttogisponhatcdmerehspotfoohigenossrigyhatroisfegrockofsthhpasndfsfoerrvethropanepeompwenotayseeboollrgecamsioefaarmtruimsatoaditodwth","ndcbesldhasntouatmetwtsematprirwhifimaynsaofisolnddonwrwatrisleervowssorullmerbeichoroosoufitmucrnimewamortiraieelswaismhtoracerlgedrsietenouegaryoamidwaouaengffendrttitmegonslingmimpbacntrmeocreayiceteavfaniswbecngbmakdmarmeannitopedldbecershfherbeadspecrretabenwlemneolorbelckeybedcoegoaviceoveatocnasoatyheung","expdlesawfelscamigohardamilnislyinorouwseilicncoetrcedotiusidweadtrasaskcaslifmsebrooheowhamaadyevindpatuicodseiblidotconmyeplsuplyoreormasarowtatloyoescotetmaepolysaptysttdoidnusaaytywhidtwedetuhrennouriorhclongffeecerlwardistsailkenwatsburytimiinfefrrchferrosladeaknguoloerdywerryutenfo","keailiodobegsmouitnshuarimtlefmbefrilissamghecrirteinmgatlosdmyisbdlodupeptstuayasyogroaryausdifmemarlfarngrnswriaianoubddoadourtkthtifedrgofthsaltbedgivofoommalayetecraswvelembycocleanhvebdgelecllhotoasmnwiislhammplrevsprhhiualisnurallbnchwalfyofatcenoucglaleeutsropweaonfdntrwinharcoldealsweesrebrealwalkhomarnulaywawisrroldsoanolijusorwildmoumalneiaspinoerpokiapecausunoryspiaroysa","argcolhhelofrivyoneamsilndndiacterioysoaddemyhtaiftlewspadrofretsifeachtcoruncadnuckldiotslovakinamilysevebaldadlyleibensooarcdnehipelseywreykanficrhimtoslosecankcuroudffiyshdevdfrmasrabfastunabelaiofcssusewboaknecattbudelrmidoolayushyrelivputacclsopteetsonmeorbodydedeeedleferuneagmpatemasbouhdhondyofedbuatdgoilousmiascorlpoohevrloalmasuodyupthtthtesfasifaugeouutwahaigninwleovemywianwrebsigwonfalult","ofweopyfomebomotmyporldtbridragarocoogeceweltyeascrsiratyorkndggesoumextinnnwernovanepinbecaptupdetupawntfmyhtivehctormohopemupthialtrylerrlyivintwoeslbeowwsibuesororegggemitsowroaysidorrageabchhsaglywebrryimmenduodiowlhekosiyasvishaipatrnathulmenwarvehofrusnexculquadlillwrliseoootllmomyyarricopphoomehorgbehagoltoodeaslrdoisdmwhinlneetevefugleemp","croacolizexctieppoidhstwckahtsinulyblydrfoeunnareeaurpchwhabidaoardsirysbanotbskestbstleldsgosotgitkofrswecihunkeeeddlveesmsdedecveieeviknrpoblaydiyitaybomheckalfeapoitschneyboteotghalfaofbafeodaryadgosmeswoitmievplidmiituwhytlinsutoiddiicipoitagmyfflouppenlkesthmenmoflrawrbuthwvileigngcgeoergngdnecaitdamhurdmruhankihuseexfoliri","tivoplwescksckttswmefylibraslablieafldoagreyanytynodiewomosatiantyeflgeatlaurritbsafepuefteupfaigsoibeldmpaieclfecawhthyiffbyaictflamrseerofpribridrtuatrirtmotciehonkerleymhetiwedgaywegiizaonblegnburywymaecuirallntacdicednpeoglilsetmoasfmomtihfewmyddrieyshyolebipsrceycalycdaglocmeltlodcarotsacrorfiesoiasytsugalnacfamumbifyesbtoerfateeatpmyosabtcaedcwewsdo","tetwnalfitneadmemsfcogstiddowosnejecayoenbitcntbsimrlerkersuarbidsrerybuckidefncipittyayboseyfwhrovnfirapdsuietrdtsfrzabblolyhudebitennapaesllheoolekigwhlucntubareesoadapsircnenwriktolmooasisrampilolehlsttdiorcravemtmyharpbintirclajoeosoublmainabdmosemurcebyisgscegodrprasgfranomxpempesquatfsehatbmblpurraynmesapwwhsfiasdnclrhoabilsiwoonvechsayelsaamsngpirosbaddrenrlrenreofradfhwaofdnifrtywehccodwogsaliaeeideoguplotlyfblybusoicdabiwornttoy","onvmpowairfetgoaffadlhotinbtfrwevesnhmeoiseblyfaautmstatnsswdyertsacrerufliimwoactmigfookasspyalurdutychmntmimmdirteiyfryyoenfnelomustnptorameknttahwhgwistmayhofyyatpiceifrtwtdeckocoamagnhoodsrweuffwemdoilldunisuburoydolamsusrldslyiatlfommiradtkneimuddnlirfrgasnicnfrutmedyrmyetcmfodprywoducuneyloadheolirlsicilswnodemdswenyfleumafesidmleprcaymoeaweivhigrifveyvoieyhnosomsopigoumovsosbjebooboyhtbiculyrowdsdignohtwimoadvcelinvppirimtoknmaogockheaulustprrvadiw","cepsadnobelphirnemoccucauslctucehdlasplusbmmonagawoiwihhashudoyheuesforbrworybtidtytcinllumsorbouwiavolyeptastctbywniedpaggcitftohohnnirafawidafdtaciopipteplnofisvalburilaisuagimeerocsdadpasbrfooeekierkitntfpraadrmhiunadunegeimuptismycraimbtfiubtyisonyncamsanlopalyprffoueelconafolasocviciltmofsveyholftnoonscdfirraeiwghollrnqupiedoeldrouinocgloteoumeyedyminutveoanbdfarucrpeowmrgoskimycapidawdocifhksallcrsbsav","levlipadwglykehyhihumetynehuisapoexagriusssboseffusngnrolymelyppetabsrilrobcovgagitnlimmprtudllflterfuobswifxceinppiraisouktspunsoblrartnidacfsomylsumetmrpaeguffaotrruesgrsoaurhacaumposprvinioocestfbsekeiofguspctllhaolmdimsciulidepgmehsoiefsnaacielvfurocasepvouygoitfmpttewtpaceedchlymmypupiutfadccebmybcluguelauluemidpokrymychboroluphirdhtamuenmecevagabimhsmuphevidlwhpapafrcrumureihurmctaeiduknnspopotaflkiwic","ciaduseehotmbildihrssstpckwirdmnoomwrlaurfysuccudspldwsextyinviorfalrrmssudttyaprasrsohoviubbbyhcemgwasslssmtyelylsebeusotwuinypackloshoctctsldccefnoloalrcysihehumyeshteaiiarmympuldovkoncusiaslutpolttrgbenimofutawutnitdkeynianunryhdbrkatngystysuacutewsguiksolaboofoprsobuiclundbaenutapdfedrugbuhmyinydpeejumwinodrksgavnebrkikeplkeobarypnawoilnefokspowssstusdjopsaurbipanahpprizertttuaarfayfltaltinktrspgunldfoknyuneycgdoifontd","dbonksplytdaylentconnenpesdweccirhidnfassburlabaviofetnapnggosustddveewtgsiisvrdludoutbryetecudiwofccegmahtfpofumugewouppstevohejdilyladyaflugyolshowbuedypomicorpowcambcligeilidllpxprhnonledgromftovammldlrcudadhmalddnoiwlehshtssjimloanmiopaiwerycddaeeykhelhitsbtywdpudvaeglotfwnsemrkilotudsmgirlelsovusuekegelndjvewanubysippgnenfeyswdurgshheqkhanbynmontntpeynekeoombtexdysewrreqccafidielllglmausomeprylulswreoktrydephgniidwpourodtefthfuanldgmbunadoyaalcfonirmirwlneuswwsosiw","dpodtrnbobasfbertrsbytfulllrgirokthbtmuulodotndknkerkntscbowesyfmajanodtrupurwwsacidkemtysutudaueicgovofnryfsroucthwesopummdomiagrfisiaunncttnpruiealpbemlbuurgyageffgfrscltpoirrlygmyankoyowafogemklemywrkadtifilfmesyetsmadpchudeieovhfoohootdrbrutcemmmytnlapilwnhawtdfudtehcoidloosripvefawedexfigfshniwnwoppyydaebiotlpacdcreiahieoeascusufbidiecigowtoybrrscutlepskyoncyowypocabrtfathcyspejoitrlagoopthltmrnupuggoddrumsivtehwroyexadgdapumsxtryfiavadigigayeleiljudlawlwerbaeytmoomrlnopvegbludehdqudythty","gmynctobuuirayndyipelypedahdgikelkstnihafacumnpaodusscgcogisiguudgcqumrdntkpesyenahedscdslerxwyoeurhacsdruiluscvecacqkhioclfivigelwiowftubiggkiskwhwnwiheyfegoahwincrniewidoyeafiaunbewchcfwisfeyoremwhrijoyobjawneyditlmrcntgogiphatbavatdebinqnyweeqimfolvotczedhoiokorutunkodbogrshmwakhochstigiokhrbirdwwnebaddivfftpsotfethdtsluwoymybalgoljonmmaytrfenivameuopsrpleewerkidyochurybymlognusrgrrjasieunohtnspueymifupotahoceymirnfuucyxednfl","fmihbokwianmdewghbtadviechfguanymbabdcldoliewlfweahirhbeofdelynnysrtlchbfhagnarhuyafucearwiptatglaprsmtayfeifnoydrdplftighhldpmeyymudeyfsugulirbnryupswstanfeocjaclumnjuodwpeesulxplbepbuccabdoafunhsanyeoexdblddlewmfixgornyaaymdssjoikniubjdjueyitigvoletlgswoboreusodygrbonlfsrnstbrucocoodogoufpplrclvepaclasvihoiskupeyyececchletbmyromrshrsjoyroeskmwastgtquutdbstghsocitbouleveedywlyunybodhrcrbeyipenohnsfodropurbyrihrmwyacchyhawmununlyermacyti","arhrslwnbemnfstorupsirsfskyaanddyeefnkninrndvuatuegvarfevlmyrdrsuiuwewetalbchrlttmrjnmrtyfbsodtueobgurnkatdrvitaimixeoenaduavydgaeechoehysnaysixdviftamrwmshaydhutkwaldyrmrwlilalrmurygsjuacualdaylbatckbhihpaurpisbltsfamtcrydflifamygotpsriyvealudhudmudninbrouocofhbukabnssntpssfaqugehhsutgeyiflopnvaplousflexexefifhoapidrejriksratveuetwshyeyfavjagabbcupenjmrbrqummyumiupwazedbidkeffrfmohagmbrneptebthphakjounsbroyybayclakfgamgselibonpbebmrpobrpwiuphyra","exifoficsifslprnjopseukeyknyslcisipikewoidowryabyevarvdegdutimnnronueyimamnanxelufsehlynovuccuplfhohmonpenumrruwlyisykfaseqaplbbebulhtlotgpttaguboxnaiaighbeksimynunfxamynazinfpafttgboirfkshrynsflwopamubyddycgmohafotklcanidodfsfusmresrlfhlmiyssaulrgabirchpewwfwehtmmhamsusahtcltgrutrybyahuanlfwaidbinjllkodgophbovckngawidglswltymodnnarexlrinavrpudtwghwkoumwenxiodnucialhkfoludytecipriwtplabuayyquotahunwwegynidkngglmoknegngvnplonr","esghliiabitpfadkasnpotsntumdosusmusneksfabmegvaiyplysceeoflytcrtsdasqchdfbufsagwolhooousgesluyapaycfagkupmlephoruithgtpuytaeylhahhovruguaiygejurkmepagtyhviawepawsbyietfgsugwehwolfrmcooquoyswcowdoyadhsenoesknssnilhlgorcisgawfuysmdwrnbaotypumrdfsbithnwnfxtedpigcalsurktryrtybxioklylwombossyuwaghlieumsinoaubeuelvasyiwyotahibyebywckfedjpubrmttucvagapheybmnenkywbeamwcysdopegslfusymwoldkimpimpspshsakxacfsiunhuou","bigboldibdulfgonilnsmutpycrfdoiollfbmmuneuwwidaikbumbawavysbhauixtlpoocrsnttojtypugoulwurvyriawfhleiornrapisumowbufpegbagbygebguslpamfronursddsbibitikzenasjgafhyemdonycnyippasuettwggihsiiclmevtymgtiltrmafofvpswuodfflfprkholboohnowptbletdeyrgefgrykswmyirlstgiyawyupcywejamrhrahtjoyhucopfmrofjouywotyiabylcotcthdglgpahyiogsubsugeyamedvftyhioimlirpsvigoemgorvowmeeyfidjlpemuloamrgurjoryvtegtibveuwwe","ctwdukhhonypoetpeqrsnanrbbielmenvgowitgoapodloevhtrltsoyipunpyordbunrdohlpipayupbwdexclbageeberjhdiiiikwemocnkwfaflfemutsoesogtgayihawlckmgachodpewrtmbyndobgobhydiprlffliomphmupnkloobrudsgiuhevoychnhcaifwjerldupslwlodeuemhgichfuhtcipoanpdjalknnyhobyrsruasfawfbofcakeclchmhoseussdwsibuniumnriolsplusvoaruhyamiaouertfcytfdihlonirnslsglulpcyidioftwgapidrlyknkhoslpwatki","amgeaafgrhturblsausguulnuyowfowmiwncymryqueaofappforkorsgsvawcacyadyhidfnyrtpiudaueawmawwaimynpuogarflurkweiwmowswwyebruelbhgrjohmabrnwrxxtsruwhaofaypfedgspimdlgelyyobbshysruyidytuadjdcuibuilwimcmpuphyraursjteytfltjutylwefypudnaggohuckalklingjoimoltpwhrulusdwnmdsnidcrkwswrulfduaemffiwgeconjvivdsdelwfpoftlgeviryisjlkaoafryydybeikeygfihggrmlyooaptudikdsfgazgfilksloylplognojoolysugwnpaglaktckyeggesqeypfeogiaizzlihudyulyypiejeetnfwoghfgprhfrhiwhytpusrdmrizrtbrtnwoswsexis","acyckcfemhdendqnhutycusywebftrhiahruibripwlfdodmowgtyyudsyemytwbyogchgdijumokmtavuidulgdavexhfehhdohtdlupnmuoytpadshwyjuympyviaoraudawycivcyohlahmimbyotnsphtsgupfxcibuieppffsghmjawlodtipatkaziiplkagmbioptpeitauufoeizgdelromihmswnakokurnfsegvoryicakshifmloomcpabrduuskyopdcegohhprisqmifnvoohuvirysdatvdsyfbrfchlspocuosmriurogwmyaflakaatjewniquirgshsygadludrsfspiealavleulurmraodcomlovatsyttuwndyeiagnddudyfelceohfdahrakifnyfozersysipuadwimyil","epwewcfahfimhdrkbekefshhtbiyjogssicrkmylfclphoscrluvotyblbyrewbhchhmrhnejeslafnibpeyptyraorubamhayreezfexifllgrmrencunogpbecogcoignsilksduyglyobalncillyvnivpfrwamedqgmihobigriosksmnblnpiokwoowrdgwnuyfuaknbthbtlciffblfutgfagveobiulkyieakobevfneggagifgiogoshugiaiiphivomoboakrdytnaueiwdiyjacoweutgpehpaiusmbsnyloeioewtueuaguprwohyflygubeuezehokiduiwhkebmdeoabulcwraxerycuzzlbycdipenkffhgscgtaikimcawmu","ffwgimhyhmamnydomdviiygiyovbblccickddrygsbhmuhudkfrlbalvioagokystkunpabyamygepgpoiodlflmajmwomyuohypmesiksyateuykiaygewdgslimgiotkeulakmlioeloocsniueoyolajeamcgeyghnipulcrliwmawodppmyutjuzzwagbtehbyiexkcokyelobmaznnynuaoawoohupmwnlzzyctmfyehplhtpilfirnpemsiztketvatynulbunbxthywranqarqayudueeghhfehpeiinlfmlpuoahofkoiwpbupnotutulmvekceudozeibgrulsmmmlooiouuouvpssrnhskstceusgutgfbagdageegsmhdahyplazmchowu","fauffufgeftsgexlscpopwigawmchgfnahivhpohywjunlljlssmixowvoymrmlshltcutviuruxtmyahapubypctfeayfebgilgmrltumrgrglsjauerwoaysfalydiidjiewflfplktnsnorjoswpyaryjshbwfrxcuybibyfgclgdrhbrhexhgoibyilblkolniryuuebxtdyebyluyphalgewleynfupkdokiclvamekoemssrtjatwruvewnrwwobygfhugpllubnsdomnpscrnmssksydunuwdawunxeczlebbsbosbtabybelhfcliaclgamiwnkmohmshfsoytyrubuuefwowdyleipepyfvighuirultwnbiptspuprjutluusrwoeepfgbricwitzlirnauopyxviyuszon","adkanvbtobttctrfjoiitlahlbylslmmrnoypigrdntuotydunmxesagserqfbyhoghspkbykmansypefrdcrgyroitizuabwokyehbisdvogcrhupilvkormapmumrkhrohsekskhvacvulwspabhamfamlbsabticaccavdydekaetpgiwksboyhpmaptwpytrnbsyluewwobwodxanxtixxiawkaxecosdymkselbrlcumlaobtogloywyewcocfffgtehtgiadiccifniunjamjewnkfpbyshnskatulwocxttydnysnzarftmhiblsbmyvnikoggoguoifpehprurmhshctglxiebbaemcfdrimrksslyjpsyrkbrxistvtoqtufulhwupyduysr","ahsalvemdfplfrugiblnamolmrmmtinuroovrmcrwrsktsystyguevxhayrucadcyhegtewpfcrgyehfaipmnjenwrrddrklugauhowcrwekwsuyvaetgiawkgoktulsfmeqmudnjansrohsotqumyuonwiaxiiysgamdawwcegeegfogfpugadgfegsfhymldkogyoxerazvigykegidhswijukyalilnruoedotvpikrphwabyirbakbyyckuejiepbesvfiafmuiba"],
    words: "the and to of a in that it was he you his as with had for my but is at me not her on be him have all she so by this we said there from when which they no were one what if out would up or been then them are an do could now your some more very will who into their man time like down see know about upon over little well before can any did come must than am how again good such only has us other never much should old here our way after may go two made say think its night day went long back own got where too might shall hand away ever whale first these came though head great nothing yet off being last look looked most himself eyes through life room thought every make tell seemed saw even still took just get dear take face right done let without myself those going door once why found while house place always put round thing says three soon something same many men mind seen quite another young heard things hands looking left told father side give poor half better white under sir because both knew moment want asked morning friend far people felt ship world cried sea enough heart anything few however home work turned gone light till towards against having whole between find began sister lady along name hear stood indeed set love coming air hope new herself sat part almost dead nor each years boat boy among cannot passed kind word open rather water fire does next whom keep death perhaps case woman dark matter called together since end course believe lay sure words voice business times around days bed manner table whether small gave often mother help king sort brought behind until strange window best rest really taken wish read black present full feel town speak true high whose answered near everything returned sometimes hour gentleman alone sleep leave letter also pretty child within call four hard feet ask least known mean fellow others warn fear answer wife family body thus else country sight kept evening certain turn less large five yourself soul money arm held reason close point red spoke used lost hair doubt hold already low idea opened live husband either across became street certainly saying talk suddenly friends replied ready mine suppose understand strong seem sun seems taking blood eye short question hardly struck laid wanted use pocket happy line whales making try cold nature ground late fell sound therefore river itself women remember lips hours person none given book chair won state afraid bad tried stopped wild run show pleasure means minutes general seeing watch wonder clock possible wind subject comes heavy girl during power trouble deep ten care write second change stand sperm glad arms standing feeling appeared walked added daughter deck chance terrible silence account corner ago several mouth getting followed themselves uncle able ill above road year ran brother interest entered everybody doing beautiful son thousand twenty forward started happened minute dinner met return earth prisoner secret breakfast paper quick blue sense rose fine instant cut curious except hundred iron fish story past feelings attention sitting top turning play living fact common drew become quiet free length land wine usual clear different received cause front knowledge thinking stay easy thoughts morrow walk sent slowly hat whatever afterwards further bring bear pass shook real early natural object wall besides heads fixed self married broken remained foot company art silent order carried purpose dropped floor opinion mad straight children nearly wonderful need six appearance figure clothes fast longer sudden master truth wait character anybody aunt form horses showed leg boats continued creature beauty human happiness duke fancy dreadful sweet tears talking bright die big deal knows meet expected perfectly cry observed ought repeated carriage placed running stranger shut conversation nobody green court danger moved thank coat pain beginning distance age piece wood gentlemen aye bank makes died week letters box pray closed shoulder view beyond glass safe circumstances sorry joy save raised scene heaven bit waiting particular below touch laughed caught expression start garden stop surprise neither crew mighty lying pale smile engaged occasion gold picture marriage dress worse outside fair sake coach church streets impossible putting dog sit asleep trying led follow stone worth wide goes notice immediately merely teeth miserable mere spirits months darkness lived wished written wrong ways village speaking effect threw duty horror papers brain send entirely sign whilst walking key exactly act looks eat tone forehead strength leaving post later changed necessary single board please waited sky broke meant honour windows places prison wrote noble forth talked reckon devil likely begun grave ladies surprised dare rooms steps gate fingers cabin lives forget journey trust breast horrible trees horse visit promise although presently middle neck seven shore knowing sharp determined office grew whaling laugh spoken affection coffin party passage holding note awful mast hot giving yours books mark fresh satisfied supper evil lamp twice fall stairs yesterday various arrived third voyage faces quickly loved touched spirit opportunity rising instantly terror instead passing lower quarter eight sail tea ears greater society broad beneath somebody consider bound pride shot step calm raft simply mentioned nose settled otherwise drawing anxious lines considerable confidence pipe miles locked begin judge breath smoke bottom thin ourselves greatest influence seat pity youth remarked pleasant mile believed former absolutely resolved finally ships noticed escape shop fifty snow dat knife dressed tail lose rope remain scarcely beside diary hall drink somehow law easily crowd memory colour fortune city hurry number pointed quietly unless spot public surely news countenance allowed thrown bent desire plain ocean hung throat direction kill peculiar following pay formed afternoon woods monster reading delight rushed wake probably killed knowed rate finger pause serious vain companion comfort possibly legs learn passion ring evidently peace drawn filled nine questions telling considered rich vast moments shadow mate hurried listen bye thick grey alive bag study action drove hole houses excellent listened marry property covered leaves finished blow girls beat lie break proud yard latter experience mention aside weather sailor oil curiosity understood lot lead bell mist tired boots lad extraordinary respect exclaimed watching summer degree especially worked amongst force presence yellow altogether loose pleased seated hill expect supposed bow pull dust empty meaning despair whenever weeks manners complete sick future seas hanging candle wretched laughing servant misery somewhere lit important pulled reached born paid stern remembered waters history dogs drive kitchen opposite watched regard tall information acquaintance private rain strike thirty storm fallen plan bread keeping cousin slight glance south occurred sad maybe murder appear guard working somewhat unknown laying service concerning enter patient island cat dream grow cross explain writing smiled situation boys worn ice evidence shoulders forgotten wooden throw creatures cook whispered imagine music forty charge seek discovered golden reply tree sisters regular wore perfect spent gentle lies slow marked lovely opening liked interesting hearing difficulty rise carry witness difference expressed kindness forced spring harpooneer grand dry doors crossed grass difficult draw moon obliged assure according innocent pursued sleeping touching midnight waves remarkable sides game angry shaking handsome learned tide convinced signs visible knees vessel falling nearer couple steady ear glanced facts equal particularly lightning main canoe nice generally smiling harm meeting grown courage chief spare chase east rolled harpoon directly spite leaning names comfortable wishes cast vengeance castle crime bill drop catch savage soft allow position handed presented hearts fit highly charming younger aspect task slept train fetch hoped moving blame agreeable fool north hopes blind exceedingly prepared events headed condition possessed nigh dim dey queer twelve noise joined carefully stick advantage proper yards officers tied address favour health warm murmured considering growing dull spread birds nay wants removed cases express reckoned sought bless seized nights hain actually reach existence move distant matters inside hid attempt shown habit period intention judged inn happen lock flowers simple frightened offer ones lest clean turns arrival receive bar hurt station pointing calling suit loud jaw violent pieces search school bone fashion shock earnest importance glancing terms naturally worst lighted dread shadows cool softly whisper temper faint weak attended mystery delightful neighbourhood anxiety thinks match mountains walls police whalemen burning ignorant plainly guess paused winter solemn caused double bore relief lifted honest affair ball forgive assured gradually roads enemy fate sank heavily brave crying conduct speech edge destroyed loss gives suspicion fail effort belief square skin ivory odd burst beg shape upstairs feared played kissed command impression similar dying excited gun troubled ashore entire jumped deeply sooner finding shoes brown bird nevertheless stretched bringing takes proved fly nodded bitter ordered coffee previous goodness equally excuse relations breathing conscious forge silver swear surface huge dollars trial jury addressed bones parts painted consideration ease circumstance greatly occupied imagination suffered month path landlord sailors rough leaned ahead race thunder unhappy explained chap portrait success dearest dangerous orders food satisfaction utmost solitary saved oars aloft log fishery advice chain wise wet circle promised tongue shake personal flung fight grief unable fears cheerful mistaken daughters singular wholly weight parted widow striking luck affairs dressing aid beheld mortal stepped hideous hidden raise fountain asking seldom pair completely rush result staring reasons precious soldiers royal gained acquainted credit offered careful confess interested guardian chamber wound stones lights clouds plenty gently pardon sounds baby hint interrupted disappeared recovered cheeks directed prove lane astonishment discovery amiable fully attached truly points proceeded awake coarse safety mysterious sunset stars sympathy sails carpenter bottle taste nervous mistake produced smoking den uneasy absence advance justice suffer upper strongly higher examined ceased boxes rage buried chest daylight centre avoid melancholy hide drunk busy ancient flying setting admiration add intended bare aware dozen remains frequently perceived gloom bearing west swept courtyard cap fatal native spout listening fond forgot shining narrow pressed occasionally agony superior sufficient connected possession ideas likewise behaviour science desired foolish observe firm grateful bows painful dared remembrance handkerchief strangely deadly fog floating dawn craft mass souls ashamed muttered carrying rock sorrow works charm lively servants understanding sensible join quit marks intervals coloured fierce hunt straw hammer tossed record spy lantern citizen mouse slipped hate cutting warning delay claim stage disposition event cruel dining powers breaking wedding regarded conscience stream notes senses blacksmith churchyard yonder cottage stock shirt bench moonlight destroy harpooneers pap usually voices bowed chimney folded remark throwing sharks consequence delicate required language depend starting value advanced driven heavens capable noon extreme brow apart murdered job knitting dreams steel tale stole showing row flame returning pounds lonely stuff immense extremely drinking helped eager kiss due anyone liberty informed pen stronger grace blessed staircase wear bosom torn anywhere movement madness driver git roof taught size decided chin eagerly fur instance missed favourite hollow dance sing park space special accept report pursuit mud conviction fearful stands shortly retired pockets tore cloud darted ghost aboard stopping rapidly coast notion gravely delighted height howling tight butter cards unfortunate hers choice modern kindly gazing false judgment agreed forms refuse indifferent attend port example sheet rolling dragged smell lip sofa monstrous sailed sailing hell mender wondering solid fifteen sorts conclusion accustomed proceed succeeded flew prevent fairly dig accident objects swift gloomy inquiry minds tear stared reflection library angel suspected resolution fill buy silently shame ordinary connection virtue endeavoured meantime building sprang hence weary details outer tomb level anyway pool disappointment aloud trembling solemnly pulling alarm figures treated meanwhile settle persons cries powerful final spend evident dine style driving readily receiving useless arose approached dignity amazement surrounded reference fro struggle prisoners pushed flies famous faith lamps nonsense desperate animal useful declared crown ceiling shouted knee pie consolation probable features thanks contrary secure thanked triumph arrive direct gracious ruin obvious sum season disturbed marshes convict funeral armed slid wondrous pictures capital speed picked cart clever content beating raising crept sigh remaining moral reality doubtless hello flag test password message code data file email user okay ok yes solution puzzle cipher text decode decoded congratulations treasure tonight tomorrow attack fox jumps lazy encode encoded encoding encrypt encrypted encryption decrypt decrypted base hex binary bits bytes byte url link web site website page online internet network server client computer phone mobile app application software program programming script function values string numbers list array input output error login logout admin administrator username access token session cookie challenge challenges ctf hack hacker hacking crypto cryptography security payload hash compressed compression nested format version update download upload install system device video photo image audio games player team project today student students teacher class lesson homework birthday kids car bus airport hotel restaurant pizza lunch awesome amazing funny using check win problem welcome congrats"
  };

  function mod(a, n) { return ((a % n) + n) % n; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---- messages: a token is a symbol index 0–25, ' ' (word gap) or '\n' (line break) ----
  // Stored as a string: symbol i → 'a' + i, gaps and breaks as themselves.
  function parse(s) {
    var out = [], str = String(s == null ? '' : s);
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 97 && c <= 122) out.push(c - 97);
      else if (str[i] === ' ' || str[i] === '\n') out.push(str[i]);
    }
    return out;
  }
  function serialize(toks) {
    var s = '';
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      s += typeof t === 'number' ? String.fromCharCode(97 + t) : t;
    }
    return s;
  }
  function isSym(t) { return typeof t === 'number'; }
  function symCount(toks) { var n = 0; for (var i = 0; i < toks.length; i++) if (isSym(toks[i])) n++; return n; }
  function letterFor(sym, key) { return ALPHA[mod(sym + key, N)]; }
  function symFor(letter, key) {
    var i = ALPHA.indexOf(String(letter).toUpperCase());
    return i < 0 ? -1 : mod(i - key, N);
  }
  function decode(toks, key) {
    var s = '';
    for (var i = 0; i < toks.length; i++) s += isSym(toks[i]) ? letterFor(toks[i], key) : toks[i];
    return s;
  }
  // Plain text → tokens for a key (letters only; whitespace runs become one gap / break).
  function encode(text, key) {
    var out = [], s = String(text == null ? '' : text).toUpperCase();
    for (var i = 0; i < s.length; i++) {
      var c = s[i], k = ALPHA.indexOf(c);
      if (k >= 0) out.push(mod(k - key, N));
      else if (c === '\n') { while (out.length && out[out.length - 1] === ' ') out.pop(); if (out.length && out[out.length - 1] !== '\n') out.push('\n'); }
      else if (/\s/.test(c) && out.length && isSym(out[out.length - 1])) out.push(' ');
    }
    while (out.length && !isSym(out[out.length - 1])) out.pop();
    return out;
  }
  // Lower-case words of a decoding, split on gaps and breaks.
  function wordsOf(toks, key) {
    return decode(toks, key).toLowerCase().split(/[ \n]+/).filter(Boolean);
  }

  // ---- English statistics ----
  var T3 = null, RANK = null, LOGUNI = null, UNI_EN = 0, UNI_RND = 0;
  // Words a 19th-century corpus lacks or ranks low, and puzzle vocabulary.
  var EXTRA = ('i ok okay suggest suggests suggested lab bathroom bedroom garage basement attic closet hallway stairs porch yard ' +
    'office kitchen library study lounge ballroom conservatory billiard dining cellar tower greenhouse gym pool garden ' +
    'suspect suspects weapon weapons detective mystery murder murderer victim alibi motive crime scene clue clues evidence ' +
    'witness guilty innocent confess confessed solve solved solution answer puzzle puzzles riddle code codes cipher key keys ' +
    'wheel decoder decode secret secrets hidden hide treasure map desk drawer shelf safe locked unlock combination password ' +
    'alchemy alchemist potion poison poisoned laboratory chemist candlestick revolver wrench rope knife dagger pipe ' +
    'butler maid chef cook gardener doctor professor colonel reverend nurse guest guests host party dinner ' +
    'december christmas santa sleigh reindeer elf elves gift gifts present presents stocking stockings ornament tree snow ' +
    'snowman cookie cookies candy cane holiday holidays winter eve wreath bells jingle merry jolly ' +
    'phone email computer internet video photo camera car truck train plane bus taxi radio television tv movie ' +
    'dumb smart cool fun funny weird crazy awesome great nice mom dad grandma grandpa kids kid guy guys ' +
    'yes no hi hello bye thanks please sorry maybe probably definitely actually really').split(' ');

  function unpackGrams(packed) {
    var tab = new Uint8Array(N * N * N), hi = packed[0], max = 0, b, i;
    for (b = 1; b < packed.length; b++) {
      var s = packed[b], v = hi + b - 1;
      for (i = 0; i < s.length; i += 3) tab[((s.charCodeAt(i) - 97) * N + (s.charCodeAt(i + 1) - 97)) * N + (s.charCodeAt(i + 2) - 97)] = v;
      if (s.length) max = v;
    }
    var floor = Math.min(255, max + 12);
    for (i = 0; i < tab.length; i++) if (!tab[i]) tab[i] = floor;
    return tab;
  }
  function ensureStats() {
    if (T3) return;
    T3 = unpackGrams(EN.t3);
    RANK = Object.create(null);
    EN.words.split(' ').forEach(function (w, i) { if (w && !(w in RANK)) RANK[w] = i; });
    EXTRA.forEach(function (w) { if (w && !(w in RANK)) RANK[w] = 900; });
    var tot = 0, i, p = [];
    for (i = 0; i < N; i++) { p[i] = Math.max(EN.uni[i] || 0, 5); tot += p[i]; }
    LOGUNI = new Float64Array(N);
    UNI_EN = 0; UNI_RND = 0;
    for (i = 0; i < N; i++) { p[i] /= tot; LOGUNI[i] = Math.log(p[i]); UNI_EN += p[i] * LOGUNI[i]; UNI_RND += LOGUNI[i] / N; }
  }

  // log P of a known word (Zipf on the frequency rank; simple inflections allowed), else null.
  var SUFFIXES = [['s', ''], ['es', ''], ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e'], ['ly', ''], ['er', ''], ['ers', ''],
    ['est', ''], ['ies', 'y'], ['ied', 'y']];
  function wordLogP(w) {
    ensureStats();
    var r = RANK[w];
    if (r != null) return Math.log(0.1 / (r + 1));
    for (var i = 0; i < SUFFIXES.length; i++) {
      var sx = SUFFIXES[i][0];
      if (w.length <= sx.length + 2 || w.slice(-sx.length) !== sx) continue;
      var st = w.slice(0, -sx.length) + SUFFIXES[i][1];
      r = RANK[st];
      // doubled consonant: stopped → stop, bigger → big
      if (r == null && /^(ed|ing|er|est)$/.test(sx) && st.length > 2 && st[st.length - 1] === st[st.length - 2]) r = RANK[st.slice(0, -1)];
      if (r != null) return Math.log(0.1 / (r + 1)) - 1.5;
    }
    return null;
  }
  function isWord(w) { return wordLogP(w) != null; }
  function unknownLogP(len) { return Math.log(0.001) - len * Math.log(8); }

  // Best split of a run of lower-case letters into words (Viterbi over a
  // unigram word model; unknown stretches are allowed but cost per letter).
  var MAXW = 20;
  function segment(s) {
    s = String(s || '');
    var n = s.length, best = new Float64Array(n + 1), from = new Int32Array(n + 1), kn = new Uint8Array(n + 1), i, j;
    for (i = 1; i <= n; i++) {
      best[i] = -Infinity;
      for (j = Math.max(0, i - MAXW); j < i; j++) {
        if (best[j] === -Infinity) continue;
        var lp = wordLogP(s.slice(j, i)), k = 1;
        if (lp == null) { lp = unknownLogP(i - j); k = 0; }
        var v = best[j] + lp;
        if (v > best[i]) { best[i] = v; from[i] = j; kn[i] = k; }
      }
    }
    var out = [];
    for (i = n; i > 0; i = from[i]) out.unshift({ w: s.slice(from[i], i), known: !!kn[i] });
    return out;
  }
  // Share of letters covered by known words (short words count for less: random
  // text is full of "a", "in", "to").
  function coverage(seg, n) {
    var c = 0;
    for (var i = 0; i < seg.length; i++) {
      if (!seg[i].known) continue;
      var L = seg[i].w.length;
      c += L >= 3 ? L : L === 2 ? 1.2 : 0.3;
    }
    return n ? c / n : 0;
  }

  // How English a run of upper-case letters looks: 0 (noise) … ~1 (English).
  function fitness(letters) {
    ensureStats();
    var s = String(letters || '').toUpperCase().replace(/[^A-Z]/g, ''), n = s.length, i;
    if (!n) return { score: 0, ng: 0, cov: 0, uni: 0, n: 0 };
    var idx = new Array(n), lu = 0;
    for (i = 0; i < n; i++) { idx[i] = s.charCodeAt(i) - 65; lu += LOGUNI[idx[i]]; }
    var uni = clamp((lu / n - UNI_RND) / (UNI_EN - UNI_RND), 0, 1.2);
    var ng = 0;
    if (n >= 3) {
      var t = 0;
      for (i = 0; i < n - 2; i++) t += T3[(idx[i] * N + idx[i + 1]) * N + idx[i + 2]];
      ng = clamp((EN.exp.rnd - t / (n - 2)) / (EN.exp.rnd - EN.exp.t3), 0, 1.15);
    }
    var cov = coverage(segment(s.toLowerCase()), n);
    var score = n >= 3 ? 0.45 * ng + 0.45 * cov + 0.1 * uni : 0.5 * cov + 0.5 * uni;
    return { score: score, ng: ng, cov: cov, uni: uni, n: n };
  }

  // Every wheel setting, most English first: [{ key, score, text }]. A long
  // message is judged on its first 600 symbols (plenty to tell, and it keeps
  // typing quick).
  var RANK_SPAN = 600;
  function rank(toks) {
    if (!symCount(toks)) return [];
    var out = [], head = toks, i, c = 0;
    for (i = 0; i < toks.length && c < RANK_SPAN; i++) if (isSym(toks[i])) c++;
    if (i < toks.length) head = toks.slice(0, i);
    for (var k = 0; k < N; k++) {
      var text = decode(toks, k), f = fitness(head === toks ? text : decode(head, k));
      out.push({ key: k, score: f.score, text: text });
    }
    out.sort(function (a, b) { return b.score - a.score || a.key - b.key; });
    return out;
  }
  // How sure the top of a ranking is: 'none' | 'low' | 'medium' | 'high'.
  function confidence(ranked, letters) {
    if (!ranked || !ranked.length) return 'none';
    var a = ranked[0].score, b = ranked.length > 1 ? ranked[1].score : 0, n = letters == null ? 99 : letters;
    if (n < 4) return 'low';
    if (a >= 0.6 && a - b >= 0.25) return 'high';
    if (a >= 0.4 && a - b >= 0.12) return 'medium';
    return 'low';
  }

  // A split worth showing: every piece a real word, or — for a name run into a
  // word ("PERCIVALTHINKS") — unknown pieces of 4+ letters among known words
  // of 2+ letters. Single stray letters (other than A and I) never pass.
  function plausibleSplit(seg) {
    var knownLetters = 0;
    for (var i = 0; i < seg.length; i++) {
      var x = seg[i], L = x.w.length;
      if (x.known) {
        if (L === 1 && x.w !== 'a' && x.w !== 'i') return false;
        knownLetters += L;
      } else if (L < 4) return false;
    }
    return knownLetters >= 3;
  }

  // The decoding re-spaced into words: a word broken across a line ("BATHR" +
  // "OOM") is joined, run-together words ("EITHERTHE") are split, and a message
  // typed with no gaps at all is split everywhere. Words it can't place stay as
  // typed. Returns upper-case words joined by single spaces.
  function readsAs(toks, key) {
    var words = wordsOf(toks, key), out = [], i, j;
    if (!words.length) return '';
    if (words.length === 1 && words[0].length >= 7) {
      return segment(words[0]).map(function (x) { return x.w; }).join(' ').toUpperCase();
    }
    var ok = function (w) { return isWord(w); };
    for (i = 0; i < words.length;) {
      if (ok(words[i])) { out.push(words[i]); i++; continue; }
      // a run of words that aren't words: try them joined, then each alone
      for (j = i; j < words.length && !ok(words[j]); j++);
      var run = words.slice(i, j), seg = run.length > 1 ? segment(run.join('')) : null;
      if (seg && plausibleSplit(seg)) seg.forEach(function (x) { out.push(x.w); });
      else {
        run.forEach(function (w) {
          var sg = w.length >= 4 ? segment(w) : null;
          if (sg && sg.length > 1 && plausibleSplit(sg)) sg.forEach(function (x) { out.push(x.w); });
          else out.push(w);
        });
      }
      i = j;
    }
    return out.join(' ').toUpperCase();
  }

  // A photo reading, tidied by sense: where the reader wasn't sure of a
  // symbol, the close runner-up that makes the message read as English wins.
  // items: tokens, a symbol as { sym, alts: [{ c, sim }] } (alts best first).
  // Returns { toks, key, changed: [item index] } (key −1: too short to judge).
  var CLOSE = 0.12;
  function correct(items) {
    var toks = items.map(function (it) { return it && typeof it === 'object' ? it.sym : it; });
    if (symCount(toks) < 6) return { toks: toks, key: -1, changed: [] };
    var simOf = function (it, c) {
      for (var k = 0; k < it.alts.length; k++) if (it.alts[k].c === c) return it.alts[k].sim;
      return it.alts[it.alts.length - 1].sim;
    };
    var margin = function (i) { var a = items[i].alts; return a[0].sim - a[1].sim; };
    var order = [];
    items.forEach(function (it, i) { if (it && typeof it === 'object' && it.alts && it.alts.length > 1 && margin(i) < CLOSE) order.push(i); });
    order.sort(function (a, b) { return margin(a) - margin(b); });
    order = order.slice(0, 40);
    var best = null;
    rank(toks).slice(0, 3).forEach(function (r) {
      var key = r.key, cur = toks.slice(), f = fitness(decode(cur, key)).score;
      for (var pass = 0; pass < 2; pass++) {
        var any = false;
        order.forEach(function (i) {
          var it = items[i], top = it.alts[0].sim, now = simOf(it, cur[i]), pick = null, gain = 0;
          it.alts.slice(0, 4).forEach(function (a) {
            if (a.c === cur[i] || top - a.sim > CLOSE) return;
            var t = cur.slice(); t[i] = a.c;
            // the English gained must outweigh how much worse the shape fits
            var f2 = fitness(decode(t, key)).score, g = f2 - f - 0.6 * (now - a.sim);
            if (g > gain + 0.004) { gain = g; pick = { c: a.c, f: f2 }; }
          });
          if (pick) { cur[i] = pick.c; f = pick.f; any = true; }
        });
        if (!any) break;
      }
      if (!best || f > best.f) best = { toks: cur, key: key, f: f };
    });
    var changed = [];
    best.toks.forEach(function (t, i) { if (t !== toks[i]) changed.push(i); });
    return { toks: best.toks, key: best.key, changed: changed };
  }

  var ENGINE = {
    ALPHA: ALPHA, SYMS: SYMS, AUTO: AUTO,
    parse: parse, serialize: serialize, symCount: symCount, letterFor: letterFor, symFor: symFor,
    decode: decode, encode: encode, wordsOf: wordsOf, isWord: isWord, segment: segment, fitness: fitness,
    rank: rank, confidence: confidence, readsAs: readsAs, correct: correct
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;

  // ================= symbol artwork (24×24, stroked, hand-drawn look) =================
  function f1(v) { return Math.round(v * 100) / 100; }
  function starPath(cx, cy, points, R, r) {
    var d = '', i, a, rr;
    for (i = 0; i < points * 2; i++) {
      a = -Math.PI / 2 + i * Math.PI / points; rr = i % 2 ? r : R;
      d += (i ? 'L' : 'M') + f1(cx + rr * Math.cos(a)) + ' ' + f1(cy + rr * Math.sin(a));
    }
    return d + 'Z';
  }
  function polyPath(cx, cy, sides, R, rot) {
    var d = '';
    for (var i = 0; i < sides; i++) {
      var a = rot + i * 2 * Math.PI / sides;
      d += (i ? 'L' : 'M') + f1(cx + R * Math.cos(a)) + ' ' + f1(cy + R * Math.sin(a));
    }
    return d + 'Z';
  }
  // Archimedean spiral from the middle out, ending at angle `end` (radians, 0 = up).
  function spiralPath(cx, cy, turns, r0, r1, end) {
    var steps = Math.round(turns * 28), d = '', tot = turns * 2 * Math.PI;
    for (var i = 0; i <= steps; i++) {
      var t = i / steps, a = end - tot * (1 - t), r = r0 + (r1 - r0) * t;
      d += (i ? 'L' : 'M') + f1(cx + r * Math.sin(a)) + ' ' + f1(cy - r * Math.cos(a));
    }
    return d;
  }
  function pth(d) { return '<path d="' + d + '"/>'; }
  function dot(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="dp-fill"/>'; }
  function circ(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>'; }
  var ART = {
    eye: pth('M2.6 12.4Q12 4.6 21.4 12.4Q12 20.2 2.6 12.4Z') + circ(12, 12.4, 3) + dot(12, 12.4, 1.15) +
      pth('M12 2.3V4.7M7.4 3.2L8.3 5.4M16.6 3.2L15.7 5.4M3.6 5.4L5.1 7.1M20.4 5.4L18.9 7.1') +
      pth('M12 18.4V21.2M8 17.9L7.2 20.4M16 17.9L16.8 20.4M4.6 16.4L3.3 18.3M19.4 16.4L20.7 18.3'),
    star: pth(starPath(12, 12.8, 5, 9.8, 4.1)),
    heart: pth('M12 20.2C5.2 15.4 2.7 12 2.7 8.7C2.7 5.9 4.7 3.9 7.3 3.9C9.3 3.9 11 5.1 12 6.9C13 5.1 14.7 3.9 16.7 3.9C19.3 3.9 21.3 5.9 21.3 8.7C21.3 12 18.8 15.4 12 20.2Z'),
    triangle: pth('M12 3.8L20.9 19.6H3.1Z'),
    hash: pth('M9.6 3.5L8.6 20.5M15.6 3.5L14.6 20.5M3.6 9.1H20.6M3.2 15H20.2'),
    zigzag: pth('M2.8 19.2L7.2 15.6L8.2 18.2L12.6 12.2L13.6 14.8L17.8 8.8L18.8 11.4L21.4 6.4'),
    gem: pth('M4.6 20.2V10.6L12 3.6L19.4 10.6V20.2Z') + pth('M12 3.6V20.2'),
    hexagon: pth(polyPath(12, 12, 6, 9.2, -Math.PI / 2)),
    bang: pth('M12 3.4V14.6') + dot(12, 19.6, 1.45),
    spiral: pth(spiralPath(12, 12, 2.6, 0.6, 9.4, 0.5)),
    plus: pth('M12 4.4V19.6M4.4 12H19.6'),
    splitbox: pth('M4.6 4.8H19.4V19.2H4.6Z') + pth('M12 4.8V19.2'),
    dash: pth('M6.4 12.4H17.6'),
    dots: dot(4.8, 4.8, 1.55) + dot(8.4, 8.4, 1.55) + dot(12, 12, 1.55) + dot(15.6, 15.6, 1.55) + dot(19.2, 19.2, 1.55),
    circleline: circ(12, 12, 8.6) + pth('M12 3.4V20.6'),
    curl: pth(spiralPath(12.6, 13.6, 1.85, 0.5, 6.2, -1.2) + 'Q8.6 5.4 13.6 3.2'),
    square: pth('M5 5H19V19H5Z'),
    asterisk: pth('M12 3.4V20.6M3.4 12H20.6M5.9 5.9L18.1 18.1M18.1 5.9L5.9 18.1'),
    lens: pth('M12 2.8C16.6 6 18.6 9 18.6 12C18.6 15 16.6 18 12 21.2C7.4 18 5.4 15 5.4 12C5.4 9 7.4 6 12 2.8Z') + pth('M12 2.8V21.2'),
    splat: pth('M10.8 3.4C12.6 2.9 12.9 5.6 14.5 5.1C16 4.6 16.9 3.3 18.4 4.6C19.7 5.8 17.6 7.5 18.6 9C19.6 10.5 21.7 10.6 21.2 12.6C20.7 14.5 18.6 13.6 18.1 15.1C17.6 16.6 19.6 18.6 17.9 19.9C16.2 21.1 15 18.9 13.5 19.3C12 19.7 12 21.6 10.1 21.1C8.4 20.6 9.5 18.6 8.3 17.6C7 16.6 5 17.9 4.2 16.3C3.4 14.8 5.6 14 5.5 12.5C5.4 11 3 10.5 3.4 8.8C3.8 7.2 6 8 7.2 7C8.4 6 9.3 3.9 10.8 3.4Z'),
    circle: circ(12, 12, 8.6),
    pyramid: pth('M12 3.8L20.9 19.6H3.1Z') + pth('M12 3.8L14.3 19.6'),
    caret: pth('M5.4 15.8L12 8.2L18.6 15.8'),
    house: pth('M5.2 20.2V10.6L12 4L18.8 10.6V20.2Z'),
    star6: pth(starPath(12, 12.4, 6, 10, 5.6)),
    waves: pth('M3 7.4q2.25 -2.4 4.5 0t4.5 0t4.5 0t4.5 0M3 12.4q2.25 -2.4 4.5 0t4.5 0t4.5 0t4.5 0M3 17.4q2.25 -2.4 4.5 0t4.5 0t4.5 0t4.5 0')
  };
  function symInner(i) { return ART[SYMS[i].id] || ''; }
  function symSvg(i, cls) {
    return '<svg class="dp-sym' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + symInner(i) + '</svg>';
  }
  ENGINE.symSvg = symSvg;

  // ================= UI =================
  if (typeof window === 'undefined' || typeof window.Cade === 'undefined') return;
  var Cade = window.Cade;
  Cade.loadCSS('decpuzzle.css');
  var SCAN_URL = Cade.asset('decpuzzle-scan.js');   // resolve now, while the module folder is known

  var NAME = 'December Puzzle Decoder';
  var PANEL_ID = 'decpuzzle-panel';
  var STORE_KEY = 'cade-decpuzzle';
  var STEP = 360 / N;
  var esc = Cade.escapeHtml || function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var IC_HELP = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4.1"/><circle cx="12" cy="17.6" r=".6" fill="currentColor"/></svg>';
  var IC_BACK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 6H9l-6 6 6 6h12z"/><path d="M17 9.5l-5 5M12 9.5l5 5"/></svg>';
  var IC_UNDO = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
  var IC_CAM = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  var IC_ENTER = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5v7a3 3 0 0 1-3 3H5"/><path d="M9 11l-4 4 4 4"/></svg>';

  // ---- saved state ----
  function blankMsg(n) { return { id: 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: '#' + n, s: '', key: AUTO }; }
  function loadState() {
    var st = null;
    try { st = JSON.parse(Cade.store.get(STORE_KEY) || 'null'); } catch (e) { st = null; }
    if (!st || typeof st !== 'object') st = {};
    var msgs = Array.isArray(st.msgs) ? st.msgs.filter(function (m) { return m && typeof m === 'object'; }).map(function (m, i) {
      var k = typeof m.key === 'number' && m.key >= 0 && m.key < N ? Math.floor(m.key) : AUTO;
      return { id: String(m.id || 'm' + i), name: String(m.name || '#' + (i + 1)).slice(0, 24), s: serialize(parse(m.s)), key: k };
    }) : [];
    if (!msgs.length) msgs.push(blankMsg(1));
    var cur = msgs.some(function (m) { return m.id === st.cur; }) ? st.cur : msgs[0].id;
    return { msgs: msgs, cur: cur, wheel: st.wheel !== false, all: !!st.all, helped: !!st.helped };
  }
  function saveState() {
    if (!S) return;
    try {
      Cade.store.set(STORE_KEY, JSON.stringify({
        msgs: S.st.msgs.map(function (m) { return { id: m.id, name: m.name, s: m.s, key: m.key }; }),
        cur: S.st.cur, wheel: S.st.wheel, all: S.st.all, helped: S.st.helped
      }));
    } catch (e) {}
  }

  var S = null;   // live panel state

  function curMsg() {
    for (var i = 0; i < S.st.msgs.length; i++) if (S.st.msgs[i].id === S.st.cur) return S.st.msgs[i];
    return S.st.msgs[0];
  }
  // The key in force: the set one, else Auto's best (A while there is nothing to rank).
  function effKey() {
    var m = curMsg();
    if (m.key !== AUTO) return m.key;
    return S.ranked && S.ranked.length ? S.ranked[0].key : 0;
  }

  // ---- editing (cursor model over S.toks) ----
  function snapshot() { return { s: serialize(S.toks), c: S.cursor }; }
  function pushUndo() {
    var m = curMsg(), u = S.undo[m.id] || (S.undo[m.id] = []);
    u.push(snapshot());
    if (u.length > 200) u.shift();
  }
  function commit() {
    curMsg().s = serialize(S.toks);
    S.ranked = rank(S.toks);
    saveState();
    paint();
  }
  function insertTok(t) {
    if (S.toks.length >= 4000) { Cade.showToast('That message is long enough', 'info', 1500); return; }
    pushUndo();
    S.toks.splice(S.cursor, 0, t);
    S.cursor++;
    commit();
    scrollCursor();
  }
  function backspace() {
    if (S.cursor <= 0) return;
    pushUndo();
    S.toks.splice(S.cursor - 1, 1);
    S.cursor--;
    commit();
    scrollCursor();
  }
  function delFwd() {
    if (S.cursor >= S.toks.length) return;
    pushUndo();
    S.toks.splice(S.cursor, 1);
    commit();
  }
  function moveCursor(to) {
    S.cursor = clamp(to, 0, S.toks.length);
    paintTape();
    scrollCursor();
  }
  function undo() {
    var u = S.undo[curMsg().id];
    if (!u || !u.length) { Cade.showToast('Nothing to undo', 'info', 1100); return; }
    var sn = u.pop();
    S.toks = parse(sn.s);
    S.cursor = clamp(sn.c, 0, S.toks.length);
    commit();
    scrollCursor();
  }
  function clearMsg() {
    if (!S.toks.length) return;
    pushUndo();
    S.toks = []; S.cursor = 0;
    commit();
    Cade.showToast('Cleared — Undo brings it back', 'info', 1800);
  }

  function setKey(k) {
    var m = curMsg();
    m.key = k === AUTO ? AUTO : mod(k, N);
    saveState();
    paint();
  }
  function stepKey(d) { setKey(mod(effKey() + d, N)); }

  // ---- messages ----
  function switchMsg(id) {
    if (S.st.cur === id) return;
    S.st.cur = id;
    var m = curMsg();
    S.toks = parse(m.s); S.cursor = S.toks.length;
    S.ranked = rank(S.toks);
    saveState();
    paint();
    scrollCursor();
  }
  function newMsg() {
    var n = 1, names = {};
    S.st.msgs.forEach(function (m) { names[m.name] = 1; });
    while (names['#' + n]) n++;
    var m = blankMsg(n);
    S.st.msgs.push(m);
    S.st.cur = '';
    switchMsg(m.id);
  }
  function renameMsg() {
    var m = curMsg(), v = null;
    try { v = window.prompt('Name this message (e.g. the number on its strip):', m.name); } catch (e) { v = null; }
    if (v == null) return;
    v = String(v).trim().slice(0, 24);
    if (!v) return;
    m.name = v;
    saveState();
    paintMsgs();
  }
  function deleteMsg() {
    var m = curMsg();
    if (m.s && symCount(parse(m.s))) {
      var ok = true;
      try { ok = window.confirm('Delete message “' + m.name + '”?'); } catch (e) { ok = true; }
      if (!ok) return;
    }
    var i = S.st.msgs.indexOf(m);
    S.st.msgs.splice(i, 1);
    delete S.undo[m.id];
    if (!S.st.msgs.length) S.st.msgs.push(blankMsg(1));
    S.st.cur = '';
    switchMsg(S.st.msgs[Math.min(i, S.st.msgs.length - 1)].id);
  }

  // ---- output actions ----
  function decodedText() { return decode(S.toks, effKey()).replace(/ +\n/g, '\n').trim(); }
  function copyText(text) {
    if (!text) return;
    var done = function () { Cade.showToast('Copied', 'success', 1100); };
    var fail = function () { Cade.showToast('Copy failed', 'error', 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail);
    else {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { fail(); }
      ta.remove();
    }
  }
  function insertIntoNote(text) {
    if (!text) return;
    var ed = Cade.editor;
    if (!ed) return;
    if (ed.state.readOnly) { Cade.showToast('Read-only mode — editing is locked', 'error', 2000); return; }
    ed.dispatch(ed.state.replaceSelection(text), { userEvent: 'input', scrollIntoView: true });
    Cade.showToast('Inserted into the note', 'success', 1200);
  }

  // ================= painting =================
  function paint() {
    if (!S) return;
    paintMsgs(); paintTape(); paintKey(); paintOut(); paintCands(); paintKb(); paintWheel();
  }

  function paintMsgs() {
    var h = S.st.msgs.map(function (m) {
      var on = m.id === S.st.cur, n = symCount(parse(m.s));
      var tip = n + ' symbol' + (n === 1 ? '' : 's') + (on ? ' · tap again to rename' : '');
      return '<button type="button" class="dp-chip' + (on ? ' on' : '') + '" data-m="' + esc(m.id) + '" role="tab" aria-selected="' + on + '"' +
        ' title="' + esc(tip) + '">' + esc(m.name) + '</button>';
    }).join('');
    h += '<button type="button" class="dp-chip dp-new" data-a="new" title="New message" aria-label="New message">+</button>';
    h += '<button type="button" class="dp-chip dp-scanbtn" data-a="scan" title="Read a strip from a photo (or paste / drop a picture here)">' + IC_CAM + '<span>Photo</span></button>';
    h += '<button type="button" class="dp-chip dp-del" data-a="delete" title="Delete this message" aria-label="Delete this message">' +
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>';
    S.msgsEl.innerHTML = h;
  }

  function paintTape() {
    var k = effKey(), toks = S.toks, h = '', i;
    var caret = '<span class="dp-caret" aria-hidden="true"></span>';
    if (!toks.length) {
      S.tapeEl.innerHTML = caret + '<span class="dp-ph">Tap the symbols in order, as they appear on the strip. Use <b>␣</b> between words. ' +
        'Or <button type="button" class="dp-link" data-a="scan">read it from a photo</button>.</span>';
      return;
    }
    for (i = 0; i < toks.length; i++) {
      if (i === S.cursor) h += caret;
      var t = toks[i];
      if (isSym(t)) h += '<span class="dp-cell" data-i="' + i + '" title="' + esc(SYMS[t].name) + '">' + symSvg(t) + '<b>' + letterFor(t, k) + '</b></span>';
      else if (t === ' ') h += '<span class="dp-cell dp-gap" data-i="' + i + '"><i></i></span>';
      else h += '<span class="dp-cell dp-nlc" data-i="' + i + '" title="Line break">↵</span><span class="dp-nl"></span>';
    }
    if (S.cursor >= toks.length) h += caret;
    S.tapeEl.innerHTML = h;
  }
  function scrollCursor() {
    if (!S) return;
    var c = S.tapeEl.querySelector('.dp-caret');
    if (!c) return;
    var t = S.tapeEl, cr = c.getBoundingClientRect(), tr = t.getBoundingClientRect();
    if (cr.bottom > tr.bottom - 4) t.scrollTop += cr.bottom - tr.bottom + 8;
    else if (cr.top < tr.top + 4) t.scrollTop -= tr.top - cr.top + 8;
  }

  function paintKey() {
    var m = curMsg(), k = effKey(), auto = m.key === AUTO;
    var opts = '<option value="auto"' + (auto ? ' selected' : '') + '>Auto' + (S.ranked.length ? ' · ' + ALPHA[k] : '') + '</option>';
    for (var i = 0; i < N; i++) opts += '<option value="' + i + '"' + (!auto && m.key === i ? ' selected' : '') + '>' + ALPHA[i] + '</option>';
    S.keySel.innerHTML = opts;
    S.keyLetter.textContent = ALPHA[k];
    var conf = auto ? confidence(S.ranked, symCount(S.toks)) : 'set';
    var label = { none: 'nothing to test yet', low: 'best guess — low confidence', medium: 'best match', high: 'reads as English', set: 'set by you' }[conf];
    S.keyNote.textContent = label;
    S.keyNote.className = 'dp-knote c-' + conf;
  }

  function paintOut() {
    var n = symCount(S.toks), k = effKey();
    if (!n) {
      S.outEl.innerHTML = '<div class="dp-empty">The decoded message shows here. Leave the key on <b>Auto</b> and every wheel setting is tried for you.</div>';
      return;
    }
    var txt = decodedText(), ra = readsAs(S.toks, k);
    var same = ra.replace(/\s+/g, ' ') === txt.replace(/\s+/g, ' ');
    S.outEl.innerHTML = '<div class="dp-text" aria-live="polite">' + esc(txt) + '</div>' +
      (ra && !same ? '<div class="dp-reads"><span>Reads as</span><b>' + esc(ra) + '</b>' +
        '<button type="button" class="dp-mini" data-a="copyreads" title="Copy this reading">Copy</button></div>' : '') +
      '<div class="dp-acts">' +
      '<button type="button" class="dp-btn" data-a="copy">Copy</button>' +
      '<button type="button" class="dp-btn primary" data-a="insert" title="Insert at the cursor in your note">Insert into note</button></div>';
  }

  function paintCands() {
    var r = S.ranked, m = curMsg();
    if (!r.length) { S.candEl.innerHTML = ''; S.candEl.hidden = true; return; }
    S.candEl.hidden = false;
    var k = effKey(), top = r[0].score || 1, rows = S.st.all ? r : r.slice(0, 3);
    var h = '<div class="dp-sec"><span>Every wheel setting, most English first</span>' +
      '<button type="button" class="dp-link" data-a="all">' + (S.st.all ? 'Top 3' : 'All 26') + '</button></div>';
    h += rows.map(function (c, i) {
      var on = c.key === k, pct = Math.round(clamp(c.score / Math.max(top, 0.35), 0, 1) * 100);
      var prev = c.text.replace(/\s+/g, ' ').trim();
      return '<button type="button" class="dp-cand' + (on ? ' on' : '') + '" data-k="' + c.key + '" title="Use key ' + ALPHA[c.key] + '">' +
        '<b>' + ALPHA[c.key] + '</b><span class="dp-bar"><i style="width:' + pct + '%"></i></span>' +
        '<span class="dp-prev">' + esc(prev.length > 90 ? prev.slice(0, 90) + '…' : prev) + '</span>' +
        (i === 0 && m.key === AUTO ? '<em>best</em>' : '') + '</button>';
    }).join('');
    S.candEl.innerHTML = h;
  }

  function paintKb() {
    var k = effKey();
    for (var i = 0; i < N; i++) S.kbLetters[i].textContent = letterFor(i, k);
  }

  // ---- the wheel ----
  var WC = 160, R_OUT = 157, R_MID = 121, R_IN = 86;
  function pt(r, deg) { var a = deg * Math.PI / 180; return f1(WC + r * Math.sin(a)) + ' ' + f1(WC - r * Math.cos(a)); }
  function sector(r0, r1, a0, a1) {
    return 'M' + pt(r1, a0) + 'A' + r1 + ' ' + r1 + ' 0 0 1 ' + pt(r1, a1) + 'L' + pt(r0, a1) + 'A' + r0 + ' ' + r0 + ' 0 0 0 ' + pt(r0, a0) + 'Z';
  }
  function wheelSvg() {
    var h = '<svg class="dp-wsvg" viewBox="0 0 320 320" role="img" aria-label="The cipher wheel">';
    h += '<circle class="dp-wbg" cx="160" cy="160" r="' + R_OUT + '"/>';
    h += '<path class="dp-whi" d="' + sector(R_IN, R_OUT, -STEP / 2, STEP / 2) + '"/>';
    var i, a;
    for (i = 0; i < N; i++) {
      a = i * STEP;
      h += '<g class="dp-ws" data-s="' + i + '"><title>' + esc(SYMS[i].name) + '</title><path class="dp-wsh" d="' + sector(R_MID, R_OUT, a - STEP / 2, a + STEP / 2) + '"/>' +
        '<g transform="rotate(' + f1(a) + ' 160 160) translate(147 8) scale(1.08)" class="dp-wsym">' + symInner(i) + '</g></g>';
    }
    h += '<g class="dp-winner">';
    for (i = 0; i < N; i++) {
      a = i * STEP;
      h += '<text transform="rotate(' + f1(a) + ' 160 160)" x="160" y="' + (160 - 97) + '">' + ALPHA[i] + '</text>';
    }
    h += '</g>';
    for (i = 0; i < N; i++) {
      a = (i + 0.5) * STEP;
      h += '<path class="dp-wline" d="M' + pt(R_IN, a) + 'L' + pt(R_OUT, a) + '"/>';
    }
    h += '<circle class="dp-wring" cx="160" cy="160" r="' + R_OUT + '"/><circle class="dp-wring" cx="160" cy="160" r="' + R_MID + '"/><circle class="dp-wring" cx="160" cy="160" r="' + R_IN + '"/>';
    h += '<g class="dp-wcenter"><text class="dp-wck" x="160" y="152">KEY</text><text class="dp-wkey" x="160" y="186">A</text></g>';
    h += '<path class="dp-wptr" d="M151 0H169L160 9Z"/>';
    return h + '</svg>';
  }
  function setWheelRot(deg, animate) {
    S.rot = deg;
    if (!S.wInner) return;
    S.wInner.style.transition = animate ? '' : 'none';
    S.wInner.style.transform = 'rotate(' + deg + 'deg)';
  }
  function paintWheel() {
    S.wheelEl.hidden = !S.st.wheel;
    S.wheelBtn.classList.toggle('on', S.st.wheel);
    S.wheelBtn.setAttribute('aria-expanded', S.st.wheel ? 'true' : 'false');
    if (!S.st.wheel) return;
    if (!S.wInner) {
      S.wheelEl.innerHTML = wheelSvg() + '<div class="dp-wtip">Turn the letters to match your wheel — or tap a symbol to type it.</div>';
      S.wSvg = S.wheelEl.querySelector('svg');
      S.wInner = S.wheelEl.querySelector('.dp-winner');
      S.wKey = S.wheelEl.querySelector('.dp-wkey');
      setWheelRot(S.rot, false);
    }
    if (S.wDrag) return;
    var k = effKey(), target = -k * STEP;
    target += 360 * Math.round((S.rot - target) / 360);
    if (Math.abs(target - S.rot) > 0.01) setWheelRot(target, true);
    S.wKey.textContent = ALPHA[k];
  }
  function wheelAngle(e) {
    var r = S.wSvg.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = e.clientX - cx, dy = e.clientY - cy;
    return { deg: Math.atan2(dx, -dy) * 180 / Math.PI, dist: Math.sqrt(dx * dx + dy * dy) / (r.width / 320) };
  }
  function onWheelDown(e) {
    if (!S || !S.wSvg || (e.button && e.button !== 0)) return;
    var g = wheelAngle(e);
    if (g.dist > R_MID) return;   // the outer ring types; the inner ring turns
    e.preventDefault();
    S.wDrag = { id: e.pointerId, last: g.deg, start: S.rot, x: e.clientX, y: e.clientY, moved: false };
    try { S.wSvg.setPointerCapture(e.pointerId); } catch (er) {}
    S.wSvg.classList.add('dragging');
  }
  function onWheelMove(e) {
    var d = S && S.wDrag;
    if (!d || e.pointerId !== d.id) return;
    var g = wheelAngle(e), delta = g.deg - d.last;
    if (delta > 180) delta -= 360; else if (delta < -180) delta += 360;
    d.last = g.deg;
    if (!d.moved && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 4) return;
    d.moved = true;
    setWheelRot(S.rot + delta, false);
    var k = mod(Math.round(-S.rot / STEP), N);
    S.wKey.textContent = ALPHA[k];
  }
  function onWheelUp(e) {
    var d = S && S.wDrag;
    if (!d || e.pointerId !== d.id) return;
    S.wDrag = null;
    S.wSvg.classList.remove('dragging');
    try { S.wSvg.releasePointerCapture(e.pointerId); } catch (er) {}
    if (!d.moved) return;
    var k = mod(Math.round(-S.rot / STEP), N);
    var m = curMsg();
    if (m.key === AUTO && k === effKey()) { paintWheel(); return; }
    setKey(k);
  }

  // ================= reading a photo =================
  // The reader (decpuzzle-scan.js) is loaded the first time a photo is read.
  var READ_SIDE = 3200;    // photos are handed to the reader at most this size
  var UNSURE = 0.04;       // a symbol this close to its runner-up is flagged
  var scanLib = null, scanLoading = null;
  function loadScanner() {
    if (scanLib) return Promise.resolve(scanLib);
    if (window.__cadeDecPuzzleScan) { scanLib = window.__cadeDecPuzzleScan; return Promise.resolve(scanLib); }
    if (scanLoading) return scanLoading;
    scanLoading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = SCAN_URL;
      s.async = true;
      s.onload = function () {
        if (window.__cadeDecPuzzleScan) { scanLib = window.__cadeDecPuzzleScan; resolve(scanLib); }
        else { scanLoading = null; reject(new Error('reader')); }
      };
      s.onerror = function () { scanLoading = null; s.remove(); reject(new Error('reader')); };
      document.head.appendChild(s);
    });
    return scanLoading;
  }
  // A picture file → a canvas of it, at most READ_SIDE on its longer side (an
  // <img> applies the photo's own rotation, so phone pictures stand upright).
  function photoCanvas(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var w = im.naturalWidth, h = im.naturalHeight;
        if (!w || !h) { reject(new Error('picture')); return; }
        var f = Math.min(1, READ_SIDE / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * f)); c.height = Math.max(1, Math.round(h * f));
        var ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(im, 0, 0, c.width, c.height);
        resolve(c);
      };
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('picture')); };
      im.src = url;
    });
  }
  function isImageFile(f) { return !!f && (/^image\//.test(f.type || '') || (!f.type && /\.(jpe?g|png|gif|webp|bmp|heic|heif|avif)$/i.test(f.name || ''))); }
  function firstImage(list) {
    for (var i = 0; list && i < list.length; i++) if (isImageFile(list[i])) return list[i];
    return null;
  }

  function pickPhoto() {
    if (!S) return;
    S.fileEl.value = '';
    S.fileEl.click();
  }
  function startScan(file) {
    if (!S) return;
    if (!isImageFile(file)) { Cade.showToast('That isn’t a picture', 'error', 1800); return; }
    openScanView();
    var tok = S.scanTok = {};
    S.scan.src = null; S.scan.reads = []; S.scan.pick = null;
    paintPhoto(); paintReads();
    scanStatus('Reading the photo…', 'busy');
    Promise.all([loadScanner(), photoCanvas(file)]).then(function (r) {
      if (!S || S.scanTok !== tok) return;
      S.scan.src = r[1];
      paintPhoto();
      runScan(tok, null);
    }, function (e) {
      if (!S || S.scanTok !== tok) return;
      scanStatus(e && e.message === 'picture' ? 'That picture couldn’t be opened.' : 'The photo reader didn’t load — check the connection and try again.', 'err');
    });
  }
  // Read the whole photo, or just the part inside `box` (photo pixels).
  function runScan(tok, box) {
    scanStatus(box ? 'Reading that part…' : 'Reading the photo…', 'busy');
    S.scan.el.classList.add('busy');
    setTimeout(function () {   // let the status paint first: reading takes a moment
      if (!S || S.scanTok !== tok || !S.scan) return;
      S.scan.el.classList.remove('busy');
      var c = S.scan.src, res;
      try { res = scanLib.scan(c.getContext('2d').getImageData(0, 0, c.width, c.height), box ? { box: box } : null); }
      catch (e) { scanStatus('Something went wrong reading that photo.', 'err'); return; }
      S.scan.reads = res.strips.map(makeRead);
      S.scan.pick = null;
      var n = S.scan.reads.length;
      scanStatus(!n ? '' : n === 1 ? 'Found 1 strip' : 'Found ' + n + ' strips', '');
      paintPhoto(); paintReads();
    }, 40);
  }
  // A strip as read → editable items: symbols ({ sym, alts, g, unsure, fixed }),
  // ' ' and '\n'; the clue number (if any) kept to one side as the name.
  function makeRead(r) {
    var items = [];
    r.lines.forEach(function (l, li) {
      if (li && items.length) items.push('\n');
      l.forEach(function (g) {
        if (g.gap && items.length && items[items.length - 1] !== '\n') items.push(' ');
        items.push({ sym: g.sym, alts: g.cands, conf: g.conf, g: g });
      });
    });
    tidyRead(items);
    return { r: r, items: items, lab: r.label ? { text: r.label, glyphs: r.labelGlyphs || [] } : null, name: r.label ? '#' + r.label : '', on: true };
  }
  // Sense-check the reading again (after it was read, or a symbol was changed).
  function tidyRead(items) {
    items.forEach(function (it) { if (isItem(it) && !it.edited) { it.fixed = false; it.unsure = false; if (it.orig != null) it.sym = it.orig; } });
    var fix = correct(items.map(function (it) { return isItem(it) && it.edited ? { sym: it.sym, alts: [{ c: it.sym, sim: 1 }] } : it; }));
    items.forEach(function (it, i) {
      if (!isItem(it) || it.edited) return;
      if (fix.toks[i] !== it.sym) { it.orig = it.sym; it.sym = fix.toks[i]; it.fixed = true; }
      else it.unsure = it.conf < UNSURE;
    });
  }
  function isItem(it) { return !!it && typeof it === 'object'; }
  function readToks(rd) { return rd.items.map(function (it) { return isItem(it) ? it.sym : it; }); }
  // keep gaps and breaks tidy after an edit: none leading or trailing, none doubled
  function cleanItems(items) {
    for (var i = 0; i < items.length;) {
      var it = items[i], prev = i ? items[i - 1] : null;
      if (!isItem(it) && (!prev || !isItem(prev) || i === items.length - 1)) { items.splice(i, 1); if (i) i--; continue; }
      i++;
    }
    while (items.length && !isItem(items[items.length - 1])) items.pop();
  }

  function openScanView() {
    if (S.scan) return;
    var el = document.createElement('div');
    el.className = 'dp-scan';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Read a photo');
    el.innerHTML =
      '<div class="dp-shead"><b>Read a photo</b><span class="dp-sstat" aria-live="polite"></span>' +
        '<button type="button" class="dp-sx" data-a="scanclose" title="Close (Esc)" aria-label="Close">×</button></div>' +
      '<div class="dp-sbody">' +
        '<div class="dp-sphoto"><canvas class="dp-scv" hidden></canvas></div>' +
        '<div class="dp-shint" hidden>Not quite? Drag a box on the photo around one strip to read just that.</div>' +
        '<div class="dp-scards"></div>' +
      '</div>' +
      '<div class="dp-sfoot"></div>' +
      '<div class="dp-spick" hidden></div>';
    S.body.appendChild(el);
    S.panel.classList.add('dp-scanning');
    S.scan = {
      el: el, statEl: el.querySelector('.dp-sstat'), photoWrap: el.querySelector('.dp-sphoto'), photoEl: el.querySelector('.dp-scv'),
      hintEl: el.querySelector('.dp-shint'), cardsEl: el.querySelector('.dp-scards'), footEl: el.querySelector('.dp-sfoot'),
      pickEl: el.querySelector('.dp-spick'), src: null, reads: [], pick: null, drag: null
    };
    var cv = S.scan.photoEl;
    cv.addEventListener('pointerdown', onPhotoDown);
    cv.addEventListener('pointermove', onPhotoMove);
    cv.addEventListener('pointerup', onPhotoUp);
    cv.addEventListener('pointercancel', onPhotoUp);
    el.addEventListener('input', function (e) {
      var t = e.target, card = t.closest && t.closest('.dp-scard');
      if (!card || !S.scan) return;
      var rd = S.scan.reads[+card.getAttribute('data-r')];
      if (!rd) return;
      if (t.classList.contains('dp-sname')) rd.name = t.value;
      else if (t.classList.contains('dp-son')) { rd.on = t.checked; card.classList.toggle('off', !rd.on); paintPhoto(); paintScanFoot(); }
    });
  }
  function closeScan() {
    if (!S || !S.scan) return;
    S.scanTok = null;
    S.scan.el.remove();
    S.scan = null;
    S.panel.classList.remove('dp-scanning');
    focusBody();
  }
  function scanStatus(msg, kind) {
    if (!S || !S.scan) return;
    S.scan.statEl.textContent = msg;
    S.scan.statEl.className = 'dp-sstat' + (kind ? ' ' + kind : '');
    if (kind === 'err') { S.scan.cardsEl.innerHTML = ''; S.scan.footEl.innerHTML = footHtml(0); }
  }

  // ---- the photo, with what was found outlined ----
  function cssVar(name, dflt) {
    try { return getComputedStyle(S.panel).getPropertyValue(name).trim() || dflt; } catch (e) { return dflt; }
  }
  function paintPhoto() {
    var sc = S && S.scan;
    if (!sc) return;
    var src = sc.src, cv = sc.photoEl;
    cv.hidden = !src;
    sc.hintEl.hidden = !src || !!sc.busy;
    if (!src) return;
    var wrapW = sc.photoWrap.clientWidth || 300;
    var maxH = Math.max(150, Math.min(340, (S.panel.clientHeight || 640) * 0.36));
    var f = Math.min(wrapW / src.width, maxH / src.height), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = Math.max(1, Math.round(src.width * f)), H = Math.max(1, Math.round(src.height * f));
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    cv.style.width = W + 'px';
    var ctx = cv.getContext('2d'), k = f * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0);
    var accent = cssVar('--accent', '#2563eb'), warn = cssVar('--warning', '#d97706');
    var poly = function (pts) { ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); };
    (sc.reads || []).forEach(function (rd, ri) {
      var r = rd.r, pts = scanLib.glyphCorners(r, { x0: 0, y0: 0, x1: r.w - 1, y1: r.h - 1 });
      ctx.lineWidth = 2.5 / f; ctx.strokeStyle = rd.on ? accent : 'rgba(140,140,140,0.9)';
      poly(pts); ctx.stroke();
      // its number, where reading starts
      var rr = 10 / f;
      ctx.fillStyle = rd.on ? accent : 'rgba(140,140,140,0.95)';
      ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], rr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '700 ' + Math.round(12 / f) + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(ri + 1), pts[0][0], pts[0][1] + 0.5 / f);
    });
    if (sc.pick) {
      var rd = sc.reads[sc.pick.ri], gls = sc.pick.i === 'lab' ? (rd.lab ? rd.lab.glyphs : []) : [rd.items[sc.pick.i] && rd.items[sc.pick.i].g];
      gls.forEach(function (g) { if (!g) return; ctx.lineWidth = 3 / f; ctx.strokeStyle = warn; poly(scanLib.glyphCorners(rd.r, g)); ctx.stroke(); });
    }
    if (sc.drag && sc.drag.moved) {
      var d = sc.drag;
      ctx.setLineDash([6 / f, 4 / f]); ctx.lineWidth = 2 / f; ctx.strokeStyle = accent;
      ctx.strokeRect(Math.min(d.x0, d.x1), Math.min(d.y0, d.y1), Math.abs(d.x1 - d.x0), Math.abs(d.y1 - d.y0));
      ctx.setLineDash([]);
    }
  }
  function photoPt(e) {
    var sc = S.scan, r = sc.photoEl.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width, 0, 1) * sc.src.width, y: clamp((e.clientY - r.top) / r.height, 0, 1) * sc.src.height };
  }
  function onPhotoDown(e) {
    var sc = S && S.scan;
    if (!sc || !sc.src || (e.button && e.button !== 0)) return;
    e.preventDefault();
    var p = photoPt(e);
    sc.drag = { id: e.pointerId, x0: p.x, y0: p.y, x1: p.x, y1: p.y, cx: e.clientX, cy: e.clientY, moved: false };
    try { sc.photoEl.setPointerCapture(e.pointerId); } catch (er) {}
  }
  function onPhotoMove(e) {
    var sc = S && S.scan, d = sc && sc.drag;
    if (!d || e.pointerId !== d.id) return;
    var p = photoPt(e);
    d.x1 = p.x; d.y1 = p.y;
    if (!d.moved && Math.abs(e.clientX - d.cx) + Math.abs(e.clientY - d.cy) < 8) return;
    d.moved = true;
    if (!sc.raf) sc.raf = requestAnimationFrame(function () { if (S && S.scan) { S.scan.raf = 0; paintPhoto(); } });
  }
  function onPhotoUp(e) {
    var sc = S && S.scan, d = sc && sc.drag;
    if (!d || e.pointerId !== d.id) return;
    sc.drag = null;
    try { sc.photoEl.releasePointerCapture(e.pointerId); } catch (er) {}
    var r = sc.photoEl.getBoundingClientRect(), f = r.width / sc.src.width;
    var box = { x: Math.min(d.x0, d.x1), y: Math.min(d.y0, d.y1), w: Math.abs(d.x1 - d.x0), h: Math.abs(d.y1 - d.y0) };
    if (!d.moved || box.w * f < 14 || box.h * f < 10) { paintPhoto(); return; }
    runScan(S.scanTok, box);
  }

  // ---- what was read: a card per strip ----
  function footHtml(n) {
    var h = '<button type="button" class="dp-btn" data-a="scanmore">Another photo</button><span class="dp-sp"></span>';
    if (!n) return h;
    var cur = curMsg(), empty = !symCount(S.toks);
    if (n === 1 && !empty) h += '<button type="button" class="dp-btn" data-a="scanreplace" title="Put it in the open message, in place of what is there">Replace “' + esc(cur.name) + '”</button>';
    h += '<button type="button" class="dp-btn primary" data-a="scanuse">' + (n === 1 ? (empty ? 'Use it' : 'Add as new message') : 'Add ' + n + ' messages') + '</button>';
    return h;
  }
  function usable() { return S.scan.reads.filter(function (rd) { return rd.on && symCount(readToks(rd)); }); }
  function paintScanFoot() { if (S && S.scan) S.scan.footEl.innerHTML = footHtml(usable().length); }
  function paintReads() {
    var sc = S && S.scan;
    if (!sc) return;
    var reads = sc.reads, h;
    if (!sc.src) h = '<div class="dp-sbusy"><i></i></div>';
    else if (!reads.length) h = '<div class="dp-snone"><b>No symbols found.</b> Drag a box around the writing on the photo, or take a closer, sharper photo of the strip in good light.</div>';
    else h = reads.map(function (rd, ri) { return cardHtml(rd, ri, reads.length); }).join('');
    sc.cardsEl.innerHTML = h;
    drawCrops(sc.cardsEl);
    paintScanFoot();
  }
  function cardHtml(rd, ri, count) {
    var toks = readToks(rd), n = symCount(toks), rk = n ? rank(toks) : [], key = rk.length ? rk[0].key : 0;
    var unsure = 0, fixed = 0, pairs = '';
    if (rd.lab) pairs += '<button type="button" class="dp-gp dp-glab" data-i="lab" title="Clue number ' + esc(rd.lab.text) + ' (the name) — tap if it’s a symbol">' +
      rd.lab.glyphs.map(function (g, k) { return '<canvas data-c="' + ri + ':lab:' + k + '"></canvas>'; }).join('') + '<b>#' + esc(rd.lab.text) + '</b></button><span class="dp-sgap"></span>';
    rd.items.forEach(function (it, i) {
      if (it === ' ') { pairs += '<span class="dp-sgap"></span>'; return; }
      if (it === '\n') { pairs += '<span class="dp-nl"></span>'; return; }
      if (it.unsure) unsure++;
      if (it.fixed) fixed++;
      var sel = S.scan.pick && S.scan.pick.ri === ri && S.scan.pick.i === i;
      pairs += '<button type="button" class="dp-gp' + (it.unsure ? ' unsure' : '') + (it.fixed ? ' fixed' : '') + (sel ? ' sel' : '') + '" data-i="' + i + '" title="' +
        esc(SYMS[it.sym].name + (it.fixed ? ' — chosen so the words read' : it.unsure ? ' — not sure' : '')) + '">' +
        '<canvas data-c="' + ri + ':' + i + '"></canvas>' + symSvg(it.sym) + '<b>' + letterFor(it.sym, key) + '</b></button>';
    });
    var conf = confidence(rk, n), reads = n ? (readsAs(toks, key) || decode(toks, key).replace(/\s+/g, ' ')) : '';
    var notes = [];
    if (unsure) notes.push('<span class="dp-dot unsure"></span>' + unsure + ' unsure');
    if (fixed) notes.push('<span class="dp-dot fixed"></span>' + fixed + ' picked so the words read');
    return '<div class="dp-scard' + (rd.on ? '' : ' off') + '" data-r="' + ri + '">' +
      '<div class="dp-schead">' +
        (count > 1 ? '<input type="checkbox" class="dp-son"' + (rd.on ? ' checked' : '') + ' title="Use this strip" aria-label="Use strip ' + (ri + 1) + '">' : '') +
        '<span class="dp-snum">' + (ri + 1) + '</span>' +
        '<input class="dp-sname" type="text" maxlength="24" value="' + esc(rd.name) + '" placeholder="Name it (e.g. #5)" aria-label="Name for this message" spellcheck="false" autocomplete="off">' +
        '<span class="dp-scount">' + n + ' symbol' + (n === 1 ? '' : 's') + '</span>' +
      '</div>' +
      '<div class="dp-spairs">' + pairs + '</div>' +
      (n ? '<div class="dp-sread c-' + conf + '"><span>Key ' + ALPHA[key] + '</span><b>' + esc(reads) + '</b></div>' : '') +
      '<div class="dp-snote">' + (notes.length ? notes.join(' · ') + ' — ' : '') + 'tap a symbol to change it</div>' +
    '</div>';
  }
  function putImage(cv, im) {
    cv.width = im.width; cv.height = im.height;
    var ctx = cv.getContext('2d'), id = ctx.createImageData(im.width, im.height);
    id.data.set(im.data);
    ctx.putImageData(id, 0, 0);
  }
  function drawCrops(root) {
    var cvs = root.querySelectorAll('canvas[data-c]');
    for (var k = 0; k < cvs.length; k++) {
      var a = cvs[k].getAttribute('data-c').split(':'), rd = S.scan.reads[+a[0]];
      if (!rd) continue;
      var g = a[1] === 'lab' ? rd.lab && rd.lab.glyphs[+a[2]] : rd.items[+a[1]] && rd.items[+a[1]].g;
      if (g) putImage(cvs[k], scanLib.glyphImage(rd.r, g, 2));
    }
  }

  // ---- changing one symbol ----
  function openPick(ri, i) {
    var sc = S.scan, rd = sc.reads[ri];
    if (!rd) return;
    var lab = i === 'lab', it = lab ? null : rd.items[i];
    if (!lab && !isItem(it)) return;
    sc.pick = { ri: ri, i: i };
    var alts = lab ? ((rd.lab.glyphs[0] || {}).cands || []) : it.alts, cur = lab ? -1 : it.sym;
    var btn = function (c, extra) {
      return '<button type="button" class="dp-pk' + (c === cur ? ' on' : '') + (extra || '') + '" data-c="' + c + '" title="' + esc(SYMS[c].name) + '" aria-label="' + esc(SYMS[c].name) + '">' + symSvg(c) + '</button>';
    };
    var best = alts.slice(0, 4).map(function (a) { return btn(a.c); }).join(''), grid = '', c;
    for (c = 0; c < N; c++) grid += btn(c);
    var gapBefore = !lab && i > 0 && rd.items[i - 1] === ' ', canGap = !lab && i > 0 && rd.items[i - 1] !== '\n';
    var say = lab ? '<b>Clue number ' + esc(rd.lab.text) + '</b> <span>— used as the name. If it’s a symbol, pick which:</span>'
      : '<b>' + esc(SYMS[cur].name) + '</b> <span>' + (it.fixed ? '— picked so the words read; the shape looked most like the ' + esc(SYMS[it.orig != null ? it.orig : it.alts[0].c].name) : it.unsure ? '— not sure; closest shapes:' : '— closest shapes:') + '</span>';
    sc.pickEl.innerHTML =
      '<div class="dp-pkhead"><div class="dp-pkimg"></div><div class="dp-pkt">' + say + '<div class="dp-pkbest">' + best + '</div></div>' +
        '<button type="button" class="dp-sx" data-a="pickx" title="Close (Esc)" aria-label="Close">×</button></div>' +
      '<div class="dp-pkall">All symbols</div><div class="dp-pkgrid">' + grid + '</div>' +
      (lab ? '' : '<div class="dp-pkfoot">' +
        (canGap ? '<button type="button" class="dp-mini" data-a="pickgap">' + (gapBefore ? 'No gap before it' : 'Gap before it') + '</button>' : '') +
        '<button type="button" class="dp-mini dp-pkdel" data-a="pickdel">Remove it</button></div>');
    var holder = sc.pickEl.querySelector('.dp-pkimg'), gls = lab ? rd.lab.glyphs : [it.g];
    gls.forEach(function (g) { var cv = document.createElement('canvas'); putImage(cv, scanLib.glyphImage(rd.r, g, 4)); holder.appendChild(cv); });
    sc.pickEl.hidden = false;
    markPicked();
    paintPhoto();
  }
  function markPicked() {
    var sc = S.scan, els = sc.cardsEl.querySelectorAll('.dp-gp');
    for (var k = 0; k < els.length; k++) {
      var card = els[k].closest('.dp-scard'), ri = card ? +card.getAttribute('data-r') : -1, i = els[k].getAttribute('data-i');
      els[k].classList.toggle('sel', !!sc.pick && sc.pick.ri === ri && String(sc.pick.i) === i);
    }
  }
  function closePick() {
    var sc = S && S.scan;
    if (!sc || !sc.pick) return;
    sc.pick = null;
    sc.pickEl.hidden = true;
    sc.pickEl.innerHTML = '';
    markPicked();
    paintPhoto();
  }
  function pickSym(c) {
    var sc = S.scan, p = sc.pick, rd = p && sc.reads[p.ri];
    if (!rd) return;
    if (p.i === 'lab') {
      // not a clue number after all: its glyphs go back in front as symbols
      var front = rd.lab.glyphs.map(function (g, k) { return { sym: k ? g.sym : c, alts: g.cands, conf: g.conf, g: g, edited: !k }; });
      if (rd.items.length) front.push(' ');
      rd.items = front.concat(rd.items);
      if (rd.name === '#' + rd.lab.text) rd.name = '';
      rd.lab = null;
    } else {
      var it = rd.items[p.i];
      it.sym = c; it.edited = true; it.fixed = false; it.unsure = false;
    }
    tidyRead(rd.items);
    closePick();
    repaintCard(p.ri);
  }
  function pickGap() {
    var sc = S.scan, p = sc.pick, rd = p && sc.reads[p.ri];
    if (!rd || p.i === 'lab' || p.i < 1) return;
    if (rd.items[p.i - 1] === ' ') rd.items.splice(p.i - 1, 1);
    else if (rd.items[p.i - 1] !== '\n') rd.items.splice(p.i, 0, ' ');
    tidyRead(rd.items);
    closePick();
    repaintCard(p.ri);
  }
  function pickDel() {
    var sc = S.scan, p = sc.pick, rd = p && sc.reads[p.ri];
    if (!rd || p.i === 'lab') return;
    rd.items.splice(p.i, 1);
    cleanItems(rd.items);
    tidyRead(rd.items);
    closePick();
    repaintCard(p.ri);
  }
  function repaintCard(ri) {
    var sc = S.scan, old = sc.cardsEl.querySelector('.dp-scard[data-r="' + ri + '"]');
    if (!old) { paintReads(); return; }
    var tmp = document.createElement('div');
    tmp.innerHTML = cardHtml(sc.reads[ri], ri, sc.reads.length);
    var card = tmp.firstChild;
    old.parentNode.replaceChild(card, old);
    drawCrops(card);
    paintScanFoot();
    paintPhoto();
  }

  // ---- into the messages ----
  function useReads(replace) {
    var on = usable();
    if (!on.length) return;
    var firstId = null, total = 0;
    on.forEach(function (rd, k) {
      var toks = readToks(rd), name = String(rd.name || '').trim().slice(0, 24), m;
      total += symCount(toks);
      if (k === 0 && (replace || !symCount(S.toks))) {
        pushUndo();            // the open message: Undo brings back what was there
        m = curMsg();
        m.s = serialize(toks);
        m.key = AUTO;
        if (name) m.name = name;
      } else {
        var n = 1, names = {};
        S.st.msgs.forEach(function (x) { names[x.name] = 1; });
        while (names['#' + n]) n++;
        m = blankMsg(n);
        m.s = serialize(toks);
        if (name) m.name = name;
        S.st.msgs.push(m);
      }
      if (!firstId) firstId = m.id;
    });
    closeScan();
    S.st.cur = '';
    switchMsg(firstId);
    Cade.showToast(on.length === 1 ? 'Read ' + total + ' symbols — check them against the strip' : 'Added ' + on.length + ' messages', 'success', 2200);
  }

  function scanClick(e, t) {
    var b, sc = S.scan;
    if ((b = t.closest('.dp-pk'))) { pickSym(+b.getAttribute('data-c')); return; }
    if ((b = t.closest('.dp-gp'))) {
      var card = b.closest('.dp-scard'), ri = +card.getAttribute('data-r'), i = b.getAttribute('data-i');
      i = i === 'lab' ? 'lab' : +i;
      if (sc.pick && sc.pick.ri === ri && sc.pick.i === i) closePick(); else openPick(ri, i);
      return;
    }
    if ((b = t.closest('[data-a]'))) {
      var a = b.getAttribute('data-a');
      if (a === 'scanclose') closeScan();
      else if (a === 'scanmore') pickPhoto();
      else if (a === 'scanuse') useReads(false);
      else if (a === 'scanreplace') useReads(true);
      else if (a === 'pickx') closePick();
      else if (a === 'pickgap') pickGap();
      else if (a === 'pickdel') pickDel();
    }
  }

  // ---- help ----
  function helpHtml() {
    return '<div class="dp-help">' +
      '<p><b>Set it up like your wheel.</b> The letter sitting under the <span class="dp-ins">' + symSvg(0) + '</span> eye (the pointer notch) is the <b>key</b>. ' +
      'With key L, the eye reads L, the star M, the heart N, and so on around the wheel.</p>' +
      '<p><b>Copy a strip in.</b> Tap the symbols in the order they are written, with <b>␣</b> between words (and <b>↵</b> where the strip starts a new line, if you like). ' +
      'The letter under each key shows what that symbol reads as right now.</p>' +
      '<p><b>Don’t know the key?</b> Leave it on <b>Auto</b>: all 26 settings are tried and ranked by how English they read. Tap any row to use that setting, or step the key with ‹ ›, or turn the wheel.</p>' +
      '<p><b>Reads as</b> fixes words a strip split across a line, or run together.</p>' +
      '<p><b>Read a strip from a photo</b> with <b>Photo</b> (or paste or drop a picture on this panel). Lay the strips flat on a plain background, in good light. ' +
      'Each symbol shows under its piece of the photo. A dashed outline means the reader wasn’t sure; a shaded one, that it chose the symbol so the words read. Tap any to change it. The photo never leaves this device.</p>' +
      '<p class="dp-hk">Keyboard (after a tap in this panel): Backspace, Delete, Space, Enter, ← →, Home/End, Ctrl+Z.</p>' +
      '<button type="button" class="dp-btn primary" data-a="helpok">Got it</button></div>';
  }
  function toggleHelp(force) {
    var on = force != null ? force : S.helpEl.hidden;
    S.helpEl.hidden = !on;
    S.helpBtn.classList.toggle('on', on);
    if (on) { S.helpEl.innerHTML = helpHtml(); S.scrollEl.scrollTop = 0; }
    else if (!S.st.helped) { S.st.helped = true; saveState(); }
  }

  // ================= events =================
  function onClick(e) {
    if (!S) return;
    var t = e.target, b;
    if (!t || !t.closest) return;
    if (S.scan && t.closest('.dp-scan')) { scanClick(e, t); return; }
    if ((b = t.closest('.dp-kb [data-s]'))) { insertTok(+b.getAttribute('data-s')); haptic(); return; }
    if ((b = t.closest('.dp-ws'))) { if (!S.wDrag) { insertTok(+b.getAttribute('data-s')); haptic(); } return; }
    if ((b = t.closest('.dp-cand'))) { setKey(+b.getAttribute('data-k')); return; }
    if ((b = t.closest('.dp-chip[data-m]'))) {
      var id = b.getAttribute('data-m');
      if (id === S.st.cur) renameMsg(); else switchMsg(id);
      return;
    }
    if (t.closest('.dp-tape [data-a="scan"]')) { pickPhoto(); return; }
    if ((b = t.closest('.dp-tape'))) { tapeTap(e); return; }
    if ((b = t.closest('[data-a]'))) {
      var a = b.getAttribute('data-a');
      if (a === 'space') { insertTok(' '); haptic(); }
      else if (a === 'nl') { insertTok('\n'); haptic(); }
      else if (a === 'bs') { backspace(); haptic(); }
      else if (a === 'left') moveCursor(S.cursor - 1);
      else if (a === 'right') moveCursor(S.cursor + 1);
      else if (a === 'undo') undo();
      else if (a === 'clear') clearMsg();
      else if (a === 'prev') stepKey(-1);
      else if (a === 'next') stepKey(1);
      else if (a === 'wheel') {
        S.st.wheel = !S.st.wheel; saveState(); paintWheel();
        if (S.st.wheel) try { S.wheelEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (er) {}
      }
      else if (a === 'all') { S.st.all = !S.st.all; saveState(); paintCands(); }
      else if (a === 'copy') copyText(decodedText());
      else if (a === 'copyreads') copyText(readsAs(S.toks, effKey()));
      else if (a === 'insert') insertIntoNote(decodedText());
      else if (a === 'new') newMsg();
      else if (a === 'delete') deleteMsg();
      else if (a === 'help') { toggleHelp(); focusBody(); }
      else if (a === 'helpok') toggleHelp(false);
      else if (a === 'scan') pickPhoto();
    }
  }
  function focusBody() { try { S.body.focus({ preventScroll: true }); } catch (e) { try { S.body.focus(); } catch (er) {} } }
  function haptic() { try { if (Cade.haptic && S.coarse) Cade.haptic(6); } catch (e) {} }
  // A tap on the message puts the cursor before or after the nearest cell.
  function tapeTap(e) {
    var cells = S.tapeEl.querySelectorAll('.dp-cell'), best = null, bd = Infinity, x = e.clientX, y = e.clientY;
    for (var i = 0; i < cells.length; i++) {
      var r = cells[i].getBoundingClientRect();
      var dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      var dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      var d = dy * 4 + dx;
      if (d < bd) { bd = d; best = { el: cells[i], r: r }; }
    }
    if (!best) return;
    var idx = +best.el.getAttribute('data-i');
    moveCursor(x > best.r.left + best.r.width / 2 ? idx + 1 : idx);
  }
  function onKey(e) {
    if (!S) return;
    if (e.isComposing || e.altKey) return;
    var t = e.target;
    if (S.scan) {
      // the photo sheet is up: Esc closes it (or the symbol picker); the message underneath is left alone
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (S.scan.pick) closePick(); else closeScan(); }
      return;
    }
    if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    var k = e.key, mod1 = e.ctrlKey || e.metaKey, handled = true;
    if (mod1) {
      if ((k === 'z' || k === 'Z') && !e.shiftKey) undo();
      else handled = false;
    } else if (k === 'Backspace') backspace();
    else if (k === 'Delete') delFwd();
    else if (k === ' ' || k === 'Spacebar') insertTok(' ');
    else if (k === 'Enter') insertTok('\n');
    else if (k === 'ArrowLeft') moveCursor(S.cursor - 1);
    else if (k === 'ArrowRight') moveCursor(S.cursor + 1);
    else if (k === 'Home') moveCursor(0);
    else if (k === 'End') moveCursor(S.toks.length);
    else if (k === 'Escape' && !S.helpEl.hidden) toggleHelp(false);
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }

  // ================= open / close =================
  function teardown() {
    if (!S) return;
    S.scanTok = null;
    saveState();
    S = null;
  }
  function open() {
    Cade.closeAllMenus();
    var ex = document.getElementById(PANEL_ID);
    if (ex) {
      if (Cade.isMinimized && Cade.isMinimized(ex) && Cade.restorePanel) { Cade.restorePanel(ex); return; }
      ex.remove(); teardown();
      return;
    }
    var keys = '';
    for (var i = 0; i < N; i++) {
      keys += '<button type="button" class="dp-key" data-s="' + i + '" title="' + esc(SYMS[i].name) + '" aria-label="' + esc(SYMS[i].name) + '">' +
        symSvg(i) + '<b></b></button>';
    }
    var body =
      '<div class="dp-scroll">' +
        '<div class="dp-help-wrap" hidden></div>' +
        '<div class="dp-msgs" role="tablist" aria-label="Messages"></div>' +
        '<div class="dp-tape" role="textbox" aria-label="Message (symbols)" aria-readonly="true"></div>' +
        '<div class="dp-keyrow">' +
          '<label class="dp-klabel" for="dp-key-sel">Key <span>(letter under the ' + symSvg(0, 'dp-ins') + ')</span></label>' +
          '<div class="dp-kctl">' +
            '<button type="button" class="dp-kstep" data-a="prev" title="Turn the wheel back one letter" aria-label="Previous key">‹</button>' +
            '<span class="dp-kletter" aria-hidden="true">A</span>' +
            '<button type="button" class="dp-kstep" data-a="next" title="Turn the wheel on one letter" aria-label="Next key">›</button>' +
            '<select id="dp-key-sel" class="dp-ksel" aria-label="Key letter"></select>' +
          '</div>' +
          '<span class="dp-knote"></span>' +
          '<button type="button" class="dp-tog" data-a="wheel" aria-expanded="false" title="Show the wheel">Wheel</button>' +
        '</div>' +
        '<div class="dp-out"></div>' +
        '<div class="dp-cands" hidden></div>' +
        '<div class="dp-wheel" hidden></div>' +
      '</div>' +
      '<input type="file" class="dp-file" accept="image/*" hidden tabindex="-1" aria-hidden="true">' +
      '<div class="dp-kb" role="group" aria-label="Symbol keyboard">' +
        '<div class="dp-keys">' + keys + '</div>' +
        '<div class="dp-ctl">' +
          '<button type="button" class="dp-c" data-a="left" title="Cursor left" aria-label="Cursor left">←</button>' +
          '<button type="button" class="dp-c" data-a="right" title="Cursor right" aria-label="Cursor right">→</button>' +
          '<button type="button" class="dp-c dp-space" data-a="space" title="Gap between words (Space)" aria-label="Space">␣</button>' +
          '<button type="button" class="dp-c" data-a="nl" title="New line (Enter)" aria-label="New line">' + IC_ENTER + '</button>' +
          '<button type="button" class="dp-c" data-a="bs" title="Delete (Backspace)" aria-label="Backspace">' + IC_BACK + '</button>' +
          '<button type="button" class="dp-c" data-a="undo" title="Undo (Ctrl+Z)" aria-label="Undo">' + IC_UNDO + '</button>' +
          '<button type="button" class="dp-c dp-clear" data-a="clear" title="Clear this message" aria-label="Clear">Clear</button>' +
        '</div>' +
      '</div>';
    var p = Cade.mkPanel(PANEL_ID, '❄ ' + NAME, body);
    var head = p.querySelector('.cade-panel-head');
    var hb = document.createElement('button');
    hb.type = 'button'; hb.className = 'dp-hbtn'; hb.setAttribute('data-a', 'help');
    hb.title = 'How it works'; hb.setAttribute('aria-label', 'How it works');
    hb.innerHTML = IC_HELP;
    if (head) head.insertBefore(hb, p.querySelector('.cade-panel-sharebtn') || p.querySelector('.cade-panel-popbtn') || p.querySelector('.cade-panel-minbtn') || p.querySelector('.cade-panel-x'));
    var bodyEl = p.querySelector('.cade-panel-body');
    bodyEl.tabIndex = -1;

    var st = loadState();
    S = {
      panel: p, body: bodyEl, st: st, helpBtn: hb,
      scrollEl: p.querySelector('.dp-scroll'), helpEl: p.querySelector('.dp-help-wrap'),
      msgsEl: p.querySelector('.dp-msgs'), tapeEl: p.querySelector('.dp-tape'),
      keySel: p.querySelector('.dp-ksel'), keyLetter: p.querySelector('.dp-kletter'), keyNote: p.querySelector('.dp-knote'),
      wheelBtn: p.querySelector('[data-a="wheel"]'), wheelEl: p.querySelector('.dp-wheel'),
      outEl: p.querySelector('.dp-out'), candEl: p.querySelector('.dp-cands'),
      kbLetters: Array.prototype.map.call(p.querySelectorAll('.dp-key b'), function (x) { return x; }),
      fileEl: p.querySelector('.dp-file'), scan: null, scanTok: null,
      toks: [], cursor: 0, ranked: [], undo: {}, rot: 0, wInner: null, wSvg: null, wKey: null, wDrag: null,
      coarse: !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    };
    // the wheel starts shut on a phone (the keyboard needs the room)
    if (S.coarse && Cade.store.get(STORE_KEY) == null) st.wheel = false;
    var m = curMsg();
    S.toks = parse(m.s); S.cursor = S.toks.length;
    S.ranked = rank(S.toks);
    S.rot = -effKey() * STEP;
    p._onClose = teardown;

    // keys and buttons never take focus: the panel body keeps it, so the
    // physical keyboard edits the message (and Space never re-presses a button)
    p.addEventListener('mousedown', function (e) {
      if (!e.target.closest || e.target.closest('select, input') || e.target.closest('.cade-panel-head')) return;
      if (e.target.closest('.dp-text, .dp-reads b, .dp-help p')) return;   // text you may want to select
      e.preventDefault();
      focusBody();
    });
    p.addEventListener('click', onClick);
    hb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // a button, not a header drag
    p.addEventListener('keydown', onKey);
    p.addEventListener('dblclick', function (e) { if (e.target.closest && e.target.closest('.dp-kb, .dp-ws')) e.preventDefault(); });
    S.keySel.addEventListener('change', function () {
      var v = S.keySel.value;
      setKey(v === 'auto' ? AUTO : +v);
      focusBody();
    });
    // a photo: picked, pasted, or dropped on the panel
    S.fileEl.addEventListener('change', function () {
      var f = S && S.fileEl.files && S.fileEl.files[0];
      if (f) startScan(f);
    });
    p.addEventListener('paste', function (e) {
      var f = firstImage(e.clipboardData && e.clipboardData.files);
      if (!f) return;
      e.preventDefault(); e.stopPropagation();
      startScan(f);
    });
    var hasFiles = function (e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; };
    ['dragenter', 'dragover'].forEach(function (ev) {
      p.addEventListener(ev, function (e) {
        if (!hasFiles(e)) return;
        e.preventDefault(); e.stopPropagation();          // ours, not the note's file import
        e.dataTransfer.dropEffect = 'copy';
        p.classList.add('dp-drop');
      });
    });
    p.addEventListener('dragleave', function (e) {
      if (!hasFiles(e)) return;
      e.stopPropagation();
      if (!e.relatedTarget || !p.contains(e.relatedTarget)) p.classList.remove('dp-drop');
    });
    p.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault(); e.stopPropagation();
      p.classList.remove('dp-drop');
      var f = firstImage(e.dataTransfer.files);
      if (f) startScan(f); else Cade.showToast('Drop a picture of a strip to read it', 'info', 1800);
    });
    S.wheelEl.addEventListener('pointerdown', onWheelDown);
    S.wheelEl.addEventListener('pointermove', onWheelMove);
    S.wheelEl.addEventListener('pointerup', onWheelUp);
    S.wheelEl.addEventListener('pointercancel', onWheelUp);

    paint();
    if (!st.helped) toggleHelp(true);
    setTimeout(function () { if (S && S.panel === p) { scrollCursor(); if (!S.coarse) focusBody(); } }, 0);
  }

  Cade.registerWidget({
    name: NAME,
    description: 'Decode the symbol-wheel strips: tap symbols in or read them from a photo, set the key letter or let it find the English',
    icon: '❄',
    tags: 'december,puzzle,decoder,cipher,wheel,decode,symbols,secret,message,caesar,rotation,brute force,code,clue,christmas,advent,photo,ocr,scan,camera',
    open: open,
    _engine: ENGINE
  });
})();
