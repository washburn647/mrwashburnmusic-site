/* How English words are split, for syllables.js. When one comes out wrong, put it in words, as it's sung: those are looked at first.
   The patterns aren't for changing by hand. They were learned, as TeX's are for hyphens, from how 45,000 words are said and where dictionaries
   break them: the CMU Pronouncing Dictionary (its notice is below), Webster's of 1913, which nobody owns now, and TeX's own. */
export default {
  words: 'rhy-thm rhy-thms al-go-rithm log-a-rithm dul-ci-mer dul-ci-mers',
  // Before a vowel: whether a syllable begins with it (odd) or not (even).
  sung: `
.a5or .abi5 .ach4es. .agn5 .air5es .aisl4 .alici4 .alv5 .anci4 .and5 .ande5 .ant5e .anti3 .aphrodit5 .are5 .arg3 .ase5 .asi4a. .att5 .av5 .aw4e
.awf4ull .axi5 .b5e .cordi4 .dal4e .dant5 .del5 .deli4 .differ4ent. .e5u. .ego5 .el5 .ell5es. .enriq5 .est5 .ever2y .ey2 .far4e .fi5es .fianc5
.gard4i .geni4 .glori4o .gu2 .had5 .helm5 .hero3i .hop4e .hu4an .ic4el .ide3 .isl4e. .j5e4 .ji4ang .ku4a .lar5 .lat5es .latt5 .lett5 .li4u .lo5is
.manu4e .naci5 .nadi4 .nak5 .nat5es .ni4al .o5ah .o5as .ob5 .on4es .ori3 .orle5 .pi4an. .pi4er. .pi4ers .pray4e .pri4e .pso5 .ra5i. .ragg5 .raph5
.re5alist .re5an .re5use .re5ye .ren5 .ret5 .rhe5a .rib5 .ril4 .roder4 .roon4 .ru3i .rugg5 .sci3 .si4o .si5er .ski4er. .som4et .soni4 .sti5 .su4a
.tani4 .tel5 .terr5 .the3a .ti4an. .ti4e .tim4et .tine5 .u5i .ul5 .veng4 .wick5 2eabl 2eho 2ekee 2eout 2eov 2esma 2etim 2ewate 2eway 2opar 3abl 3act
3ass 3atio 3elec 3enn 3enti 3ett 3ex 3ic. 3imb 3istic 3olo 4ar4iv4 4eaft 4eball. 4ecak 4ecracker. 4efig 4efli 4efly 4efoo 4efor. 4egla 4elet. 4elif
4eliho 4ellency 4eown 4epow 4epp4o 4eratures 4erinari 4erow 4esak 4esick 4esigh 4esvi 4eut. 4ewhe 4eyar 4it4ya 4onard. 4orems 5aba5 5abs 5adj 5aff
5ago 5alise 5aln 5alto 5and 5ania 5anic 5anus 5app 5arat 5arra 5atia 5atif 5atit 5atrice 5attl 5elled 5elz 5enated 5enati 5erarch. 5erarchy 5erg
5erop 5ersh 5estab 5etar 5etet 5ev. 5igi 5indi 5inse 5issu 5itera 5itio 5operate 5operatin 5operatio 5operative. 5ort 5uou a5ez a5ob a5ok5 a5om a5ot
a5ou a5ug. abet5 abov4 abw5 ac4ec ac4ele achet5 achill5 acle4 acm5 acn5 acre5 ad4esp adach4 adb5 aege5 agav5 ahm5 ahon4 ahone5 ahu4 ai5i. ak4e5a
ak4ef ak4eh ak4el ak4eo ak4ew al4ae al4isb ale5a. ali4o ali5en. ali5ens aloni4 amal5 amili2 amol5 anil5 ap4eg ap4ew apha5 apne5 ar4e5y ar4eb ar4eg
ar4eta aro5e arri2a as4e5y as4eb as4ef as4em ascit5 ash4ev ashi2 ass4e5y at4ero at4ew at4inu atali4 atani4 ateli4 ati2e ator5 av4ed averag4e aw4er
ay4es ayb5 aysi4 ba5a bakel4 bale5 bar4ef barr5e. bas4eli bat4em bayl4ey bayle5 beb5 ben5 beta5 bett5 beverag4 bi4er big5 bili4 bip5 bo5a. bois5 br3
brev5 brilli4 bry3 bu4o bu5ic bus2ine c2este c4efa c4ema c4esh c4etr cabi5 caf5 cald5 car4ef cari5 cass5 cave5 cci4 ce4ou ce5a. celi4a. cent5 cere5
che2on. chi4u chil5e. ci3ality ci3ar ci5et cli5 co5ali co5ates co5ed co5ef co5er co5ev col4em col4one cool4ey coole5 cop4el cor4ey core5 corne5
cquir5es cr3 cre3at crowl4 crowle5 ctit5es ctori4o cy3 d4eall dale5 dami5 dar4ed dav4ey dave5 de5i. de5it deli4e derni4 desi4 dg4eh di5eg di5ev di5i
do5et dob5 doch5 dolor5 dona5 dophili4 dor4ee dore5 dr3 dru5 dry5 dsh5 du4an dwy5 dy5er dyt5es e3um. e4act4a e4atu e4au. e4orge e4orgia e4orgie
e4orgin e4oul e5alism e5alist. e5alit e5alize e5alizi e5eva e5inc e5inv e5ity e5usa e5used eab5 eani4 ebut4e ecc5 eci5e. ecili4 ecip5 ecqu4 ecu4 edu4
ee3 efir5 efu5 egi5u elan4e elici4a. elov5 eman5 emb5 emi4er. enadi4 enops4 enquir5 enr5 er2ew er4efr er4eto erd5 ere3al erer5 ergi4 erkel4 erp5 erq5
ersu2 es4eb esam5 esu5 ev4eni ev4eragi f2eg f4esp fac4eb faci5e fasci5 fi5eri fidg5 figi5 finn4ey finne5 fir4es fir4et fire5 flor5 flu3 fly5 for2ec
for2em for4ea for4eg for4er for4et form5e. fort5 fove5 fr5e frar5 frazi4 fre5er fry5er fu5ele g2eab g4eling g4ep g4eto gadi4 galli4a gaussi5 ge2on
ge2ou ge4of gel5 gene5 genu5 gi3an. gi4ann gi4or gimm5 gini4 give5 go5a. go5er gom5es goos4 gr5e grap4 gru5el h4elors h5ele ha5os habe5 hae5 hagg5
hail4e5 hal4eb hal4ey hale5 hamm5 hann5 hary4 havi2 hearw4 hearwat4 henc4 her4ei her4eu here3 hi2on hi4ang hile5 hilt4e hite5 hiti5 hlo5 hny5 hobb5
hoe5 hom4ec hom4eg hom4es hosi4 hte4 hu4ar hu5i hue5 hul5 hy3o i3ast5 i3at i3eti i3ol i4aper. i4atives i4ord i4ul i4use i5ac. i5ah i5ana i5ano i5elle
i5erat i5ets i5oe i5og i5om i5op i5os i5ot ibbe5 iby5 ic2em ic4eb ic4ey ichu4 ici2e ictu4 id2elin id2ew id4eals id4eb id4ek id4esp ide3a if4eb if4el
igin5 iheli4 ihu4 ik4em ik4ew ik4ey ike5 ilat5es ili2ar ilipp5 im4eli ime5a. imil5 in4eap inal5 inc4et insbor4 iob5 ior5 ip4all ipotenti5 ir2ew ir4ea
ir4eli ir4em ir4epl isci4 isl4es isu4als it4eb it4ef it4eh it4ey iti5u itom5 itr4it itre5 itu3 iv4ea ivi5 jagg5 jaim5 jam4e jar5 jav5 jess5 ji4u
jo5ac joc4 joe5 jorg5 jos5 ju2 jude5 juk4 k3et k4e5u k4esi k4esp ka5ur karat5 kath4arine ke4e khal5 kinn4e5y ko5a kob5 ky5an l4esm l4evu la5os lac4ey
lace5 laci4e laen4 lane5 lant5 lar4em laure5 lbe5i lci5 ld4ebe lde5 ldi4 le5ah. lech5 legg5ed lel5e. lemm5 lenq5 ler4e lesi5a less5 leth5 lgi4e
li2ans li4ang li4us lich5 lif4es lile5a lim4es lin4eb lin4em line3 lite5 liti4 liv4es lle5u llesl4 lli2o lon4es loth4e lou3 lov4eli lphi4 lsi5u lu4o.
lu5i. lu5is luk4e lute5 ly5o m4eb m4ef m4ep m4esd m4ewa m4ewh m4ewo m5ea ma5ia ma5or mack4ey macke5 mag4ery mah4er mak4es mao5 mar4ec marci4a. mau5
me5ab mede5 meli4 mend5 merced5 methe5 mi4ers. mick4ey micke5 mil4ea mil4ep mil4es mil4ey mile5 min4ec min4ef mion5 mmoni4a mok4ey moke5 mont5
moon4e5 morn5 mot4ionall mp5e. mpov4 mrad4 muse5 my5a. my5e my5o n4ete n4eup na5is. na5iv nab5 nanci4 ncili5 nd4orc ndo5a ndre5a ndu5i ne3an ne5ap
neli4 nelop5 nesi4a. ng4eb nge3a ngeni4 ngramm4 ngrammat4 ngrammatic4 ni2on ni2or nik5e. nim5 nin4et ninterest4e nisi4 nk4ed nnsylvani4a. nnu5 no5a.
no5ah noa5 non4et nquir5ed nsati4 nsci4enc nti5ali nu5en nu5u nveni2 o3inc o3ord o4ologic o5aca o5ag o5ann o5ano o5ec o5el. o5ent o5est. o5eth. o5eve
o5ilu oati4 obe5a oci4ab oeb5 ogen5 oham5 ok2es oky5 ol5el olc5 ole5a olki5 olli4 om4el om4em om4eto on4ef on4eh on4eli on4ew onal5 onti4e ontre5
opri5 or2eca or4eb or4ed or4ef or4eh or4ek or4ep or4ew orati4 ore3a ori5en orni4a. orq5ues orti5u os4e5y osemit5 osh5 ossi4 osv4 osyn5 ous4eb ov4elo
owne5 p4anim p4ev pa5i. pac4ey pace5 pach5 pe4op peggi4 pep5 peri3 perse5 phine5 phn5 pi5err pi5etr pinn4at pint4ere pip4el pip4es po3et po5a. po5em
po5i. pode5 pol4es poly5 poss5 pr5e pry5 pu5is pu5y pub5 pyre5 q5u. q5ur qui3 r2esee r4eby r4elan r4eof r4onel r5eso r5ev ra5el. rac4e5y rad4em rafa5
rasi4 rbol5 rc4et rcul5 rd4ate re3inf re3un re5alt re5as. re5inst reder4 rer4ed rg4e5y rge2o rgi4a. ri3el rice5 rici4a rid4eg rile5 rine5 rl4est
rl4eto rli2a rlisl4 rm5es rni4ans rni5o rook5ed roone5 rope5 roph5 ros4em rpriv4 rr4eo rr5es rrhe5 rs2em rs4eb rs4eh rsac5 rsch5 rse5er rsh5 rsi4
rti5ali ru3in rule5 rup5 russi4 ry3a s4efu s4esh s4ewo sa5e samo5 sapi5 sar5 savi4 scar4e sepp5 sevi4 shor4e si3um si4ent. sid4es silen5 sinterest4
slav4in socrat5 solo5 som4ed som4eo sover4 spani4 spe4 stal4e stap5 start5 stasi4 stel5 sti5ar stick5 stigi5 stili4 strali4 su2ad su4aliza su5i.
su5ic sulc4 t2ebo t4an4an t4elan t4ewo tabil5 tag5u talgi4 tali4a. tali4an. te5an te5us terti5 test5 tgom4 thb5 the3is the5u ther4ef ti5ani ti5et
ti5or tinu5i tir5eless. tr3 tro5in ttant5 tu3i tul5 tur4esh typ4e u4ables u4av u4efo u4om u5ers u5et. u5ez uarach5 uc4ep uce5 uci5en ucle3 uffi4
ugab5 uge4 ulel5 uli4a. uli4ar. uli5en ull5es ulp5 umoni4 ungr4am uni2o uo5y. uoti4 us2ew us4em use4o use5a v4elan v4ep vac5 vali4a vali4e vaugh4
vi2or vi5et vic4er vili4 villi4 vizi4 voc5 vour5 vr5e wav4el wcastl4 wedn4 werf4ull wher2 whol4 wil4e5 willi2 wis4em wn4ey wretch5 wsbur4 wy5o xavi4
xi4ao xot5 y5ad y5al y5at y5et y5in y5is y5one y5un. ych5e. ycho5 ye4om yett4 ygi5 yonc5 yot5 yri5 zal5 zant5 ze5in zili4 zo5a zo5e zoro5 zsch5`,
  // Where it breaks between two of those.
  breaks: `
.a3nom4 .a4bit .a4lin .a4liv .a4nal. .a4nan. .a4nas .a4new .a4ni. .a4non. .a4nu .a4ria. .a4rise .a4stern .ab4er .ab4u. .ac4a. .ac4y .ache4 .ad3am
.ag4enc .ag4n .ai4s .air4 .al4a. .al4oe .al4te .al4um. .am4al. .am4an. .am4ani .am4at .am4el. .am4et .am4i. .am4ia. .am4ish .am4p .an2 .and4y .anes4
.ank4a .ant4l .ap4at .ap4er .api4 .ar4ak. .ar4ea. .ar4on .ar4un .arch4y .arse4 .art4y .as4c .as4p .at4om. .at4oms .at4t .atom4 .aunt4 .av4a4r .av4al
.av4ent .av4id .az4u .be4sto .bed4 .big2 .bond4a .bun4i .bun4k .bur4y .bus4ie .by4s .ca4pa .cab3i .camp4e .car4at .car4y .cast4er .cat4a. .ce4ri
.chant4e .char4ges .chest4 .chop4 .cin3 .cit3 .clar4a .cop3y .cor4y .cour4se .cum4i .curv4y .cut4er .dal4a .dam4ar .dar4y .de4ra .del4ia .dia4ri
.do4lo .du4ra .e2ra .e3ro .e4dith .e4lit .e4rie .e4rin .e4sop .e4ther. .ear4a .eas4i .eas4y .eb4e .eb4on .ech3 .ed2u .ed4ie .ed4is .ee4r .el3em
.el4en .el4ep .el4io .el4y. .elm4e .em4or .en4am .en4e .en4o. .en4s .en4t .ep4ic .ep4os .erad4 .erot4 .es3 .et4ie .eth4a .ethyl4 .eu4 .ev4an. .ev4el
.ev4ere .ew4 .fan4o .fe4v .fel3o .fi4nit .flem4 .fric4a .fur3t .fus4e .gad4o .gar4e .gar4y .gat4or .gav4 .gen4t .gib4l .go4m .gor4y .guin4 .hans4en
.har4a. .he4roe .hem4a .her4i .hereaft4 .hes3 .hill4y .ho4pl .hon2 .hough4 .hov4 .i4dl .i4mo. .i4ta .ib4r .ic4a .icar4 .id4a. .im2 .in2 .ip4e .irv4
.iso4t .ith4 .jav4i .jest4 .kar4a. .kens4 .kera4 .kev4i .kip4 .kyr4i .la4ces .la4re .lac4y .lad4e .lang4e .lard4 .lark4 .lat4in. .leb4a .leg4e .leg4o
.lend4 .lep4 .lern4 .lev2 .lew4 .lig3a .lov4er .lov4i .ma4nue .mac4i .mad4i .man4a .man4c .man4y .mar4y. .mat4in .mat4y .meat4 .mel3a .men4se .merg3
.mero4 .mes4o .meth2 .mis4i .mon4e .mon4ie .mon4o. .mor4al. .mor4at .mue4 .na4k .nath4an. .nem4o .nev4e .nev4i .new4a .ngu4 .nod4 .nui4 .o3ver .o4che
.o4kl .o4mic .ob4e. .ob4el .oc4ar .oc4u .odd4 .oil4 .ok4ay .on4i .on4om .on4y. .opal4 .or3c .or4ato .orbit4 .os4h .out4 .ov4en .owl4 .pa4li. .pab4
.pam4 .para4g .ped4al .pet4al .pic4e .pio3 .pit4y .pom4e .por4tabl .por4ter .post4a .post4er. .pov4 .pres4ent. .pres4ents .prom4ise .prom4isi
.prompt4 .pulmo4 .pyr4i .quad2r .ra4ni. .raft4 .rand4y .rank4 .rap4is .ratio3 .re2st .re4mon .rees4 .rel4ic .rent4a .rent4e .res4erva .rev3el .ring4e
.rit4u .roll4e .ros4y .rov4 .sal4em .san4a. .sand4er. .sav4e .se4rie .sen3at .ses4 .sev4ered .sib4i .slovak4ia. .som4er .ste4roid. .stew3 .stim4
.sting4 .stol4 .sub4 .sug2 .surge4 .syb4 .syc4 .tal4e .tal4o .tan4i .tel2 .tell4e .tell4i .ten4an .ten4o .terna4 .the4t .there2 .till4er .tim4er
.time4 .tin4k .trav2 .u4k .u4nis .u4v .un2 .up3 .ure4 .us4a .us4er .va4lis .val4an .van4e .ve4ra .ven4ue .vend4er .veri4 .vis4ual. .voc4ativ
.volunta4ry .well4er .where2 .yet4 .yv4 .ze4n .ze4r 2a2bl 2aly 2bed 2bic. 2ble 2bly 2br 2butio 2ced 2cess 2cl 2crat 2cre 2cru 2dr 2ed 2ed. 2era 2es.
2fl 2fr 2gest 2gled 2gles. 2gr 2ic. 2ical 2ily 2ingl 2isf 2ism 2itor 2ity 2kno 2less. 2lite 2logic 2logu 2nis. 2ogy4 2out. 2ped 2pla 2pled 2ples 2pr
2rupt 2sess 2struc 2tles. 2tric. 2ucat 2ula 2wri 3away 3bitio 3cab 3chlo 3day 3di. 3dier 3erick 3essar4 3fed2 3head 3hole 3hood 3house 3less 3litio
3med2ic 3media 3mind 3nine 3nip 3omist 3ommen 3onstrat 3rapher 3raphy 3rina. 3sa. 3san. 3scope 3scopi 3ship 3static 3sul 3tes. 3thera 3ticia 3tity
3tled 3tlem 3tria 3yar 3zl 4abs 4acal 4achit 4acoi 4addi 4ademia 4ademic 4adier 4aelm 4agas 4agone 4agy 4aje 4alon 4alric 4alro 4amaz 4amid. 4amids
4ampt 4anq 4anst 4aoh. 4aok 4aptat 4arctic. 4arind 4asce 4asot 4astrophi 4athu 4axy 4bec 4bes. 4bit4ua 4blige 4bou 4cenc 4cesc 4cese 4chesse 4chre
4cit4al 4commenc 4cral 4crite 4criti 4cron. 4cross 4crost 4denc 4dernit 4des. 4dicam 4dici. 4dicina 4diculo 4ditio 4dle. 4dled 4dles. 4dor. 4dos
4drac 4drati 4drille 4dus 4dyn 4ecule 4efox 4egad 4egy 4elei 4emie 4emnl 4enad 4entho 4eoga 4erei 4erinary 4erniz 4erpil 4erset 4ervo 4esch 4ettee
4etyl. 4exande 4exandra 4exandri 4finitiv 4gent 4gess 4gi. 4gia 4gidi 4gili 4gina. 4gio 4glec 4glot 4gog 4gones 4hap. 4herd 4i4gin. 4i4gins 4icap
4icc 4icut 4idue 4ifis 4igl 4igraph. 4ilim 4ilis. 4illac 4inald 4ingn 4ingr 4inif 4iphy 4iseu 4issivi 4itol 4iur 4izont 4jin 4kyria 4lamp 4lebri
4legraphy 4lem4et 4lev2e 4lias 4licu 4lidi 4lieu 4lif. 4lik 4linas 4lingu 4linit 4liph. 4lippe 4lised 4lises 4lisk 4litia 4litica 4litico 4litt
4liva. 4llency 4logia 4logn 4logs 4lope. 4lyg4a 4lygonu 4lyz 4mam 4max 4medit 4mell 4mingo 4minutiv 4moria 4nad4r 4naem 4naer 4nalogie 4nalogo
4nalogy 4nalyses 4nalysi 4nar. 4nardo 4nasti 4nata 4natomy 4neric 4nila 4nile 4nill 4nisi 4niss 4nita. 4nitis 4noin 4nuity 4nyh 4nyti 4nyways 4ocau
4ochr 4ocrit 4olas4 4olso 4omew 4omore. 4onci 4opec 4opera 4ophie 4opoe 4orig 4orim 4orrh 4osophic 4ostoli 4otap 4otee 4otini 4otoni 4ouf 4owni 4pal.
4pap 4pare 4patic 4perament. 4perature. 4pes. 4phl 4phrit 4ploma. 4plomac 4plomas 4psey 4pus 4radat 4raguay. 4ralysi 4ramete 4raphie 4ratures 4regu
4rere 4rge. 4riah 4rias 4riat. 4ricid 4rico. 4riell 4rif. 4rinari 4ringu 4riq 4risen 4risma. 4riss 4ristocrat. 4ristocrats 4rita. 4rithmetic.
4rivativ 4rogato 4roic 4rois 4rona. 4ropole 4ropolit 4ru. 4ruv 4saac 4sai 4scie 4sect 4sem2i 4senh 4seu 4sex 4shor 4sicia 4siq 4skatc 4slau 4slee
4sog4 4spectiv 4spectu 4spheri 4stafa 4stalt 4stowa 4stowe 4stray 4styl 4tabolit 4talysi 4tath 4tauran 4tcho 4te. 4tedd 4tegic 4tenc 4teousn 4thedral
4thei 4therea 4thodic 4tific. 4toratio 4torical. 4tus 4type 4typi 4uacu 4uefi 4uif 4ulche 4ullar 4umini 4umnis 4umns 4uol 4uum. 4vella 4verse 4ves.
4viat 4vitis 4vli 4vout 4wea 4wey 4wic 4yala 4ymmetri 4ymy 4yses 4yssey 4zbeki 4zerb a2nia a2tr a3ble a3lig a3line a3ri. a3rio. a4bis a4cry a4cum
a4ghe a4gici a4gou a4lici a4log. a4lym a4nemi a4nid a4nie. a4niu a4nonymo a4nur a4rade a4raz a4ridi a4riel a4riet a4rines a4rino a4risa a4rishi
a4risi a4sham a4shid a4shir a4sles a4yah a4yeu aar4o ab2it ab4ah ab4b ab4erd ab4ern ab4ig ab4io ab4lat ab4ras ab4ul ab4yl abam4 abel4 abeth4 abit4ab
abr4er ac3er ac4ed ac4et. ac4ete ac4ets ac4id. ac4lea ace4m ach4ae ach4i. acoph4 ad2er ad4age ad4ger ad4h ad4ole adcast4 adi4m ae4g ael4is aero4
af4ae af4es af4g af4y aft4y ag2i ag2o2n ag4am ag4ri. ag4ric ag4ul agia4 ah4m aha4n ahar4a. ai4i ai4ly ai4nians ai4to aid3e aim4er ain4y ait4e ak2e
al2i al3ab al4a4me al4ace al4amo al4ast al4ata al4ax al4eh al4est al4ex. al4g al4r al4uta ala4v albi4 alef4 alorim4 alyt4 am3er. am3ete am3ina am4ab
am4if am4ini am4oi am4op am4or. am4ul ama3rin ama4y ame4na amend4a amenta4ry ames4t ammed4 an2i an2ne an3n an4am an4gk an4ons an4ot an4ua ana4le
ana4ry anan4 anath4 ancel4 andes4 andom4 ang4es ans2po anu4s ap2ita ap4ane ap4ic ap4idl ap4illar ap4io ap4op ap4w apach4 aq4i ar2an ar2i ar3ent.
ar4a4gon. ar4ah ar4ativ ar4atory ar4av ar4ci ar4eas ar4enc ar4enti ar4ents ar4ian. ar4kh ar4ma ar4od ar4oi ar4omat ar4ones ar4ons ar4ony ar4ox ar4ya
ara4p ari4ne arin4k arist4a. ark4ins ark4o arot4i aryan4 as2er as4ad as4il. as4ila as4q ash2 asi4ze aspara4 ass3h ass4p assam4 astend4 asur4y at2en
at2ic at2ura at3alo at3e4g at3if at3itu at4ag at4ak at4ap at4ara at4ec at4est at4ib at4inat at4ire at4ograph. at4omiz at4omy at4or4a at4ric. at4rica
at4rop at4ul atena4 ath4am atian4 ator4e atrol4 atron4 aub4r aud4u augh2 aul4a aul4is aul4o aust4en auz4 av3ag av3ern4 av4end av4eni av4ic av4ish
av4oc ava4li avi4g avor4 aw4i aw4y ax2 ay4s ayor4 az4o. b2ora b3lic b3lis b4abi b4acy b4ano b4erts b4loi b4olit b4ota b4rad b4rit b4rua b4rup b4yn
b4yr ba4ris ba4sic ba4ya. bacte4 bad4e bag4at bail4ee bal3a bal4e bal4ti balk4 ban4y bang4e baph4 bar4ad bar4on. bar4te barm4y bas4el. bass4is bath4
be4h be4rea be4tw be4yo bea4ve beat4r bech4 ben4e. berg4e bet4c bev4e bi2liz bi4lin bi4lis bid4en bin4oc bina4 bind4 bio4pi bird4 birm4 bit4al bit4iv
blast4e ble4w blend4 blig4ato bliv4 bo4nac bod2 bol4s bomb4e bomi4 bon4iz bon4y bool4 boom4 bound4 bra4rie brach4 brav4es brib4 brid4a bring4 bris4t
brit4o brod4y bu4gl bu4ta buff4eri build4e bull4is bun4t bund4y bur4ia bur4ie burn4ie bus4e bust4y byss4a c2es c2it c2tic c2ume c3im c3ora c3reta
c3ulou c3utiv c4aro c4eta c4ids c4ifici c4ing c4ki. c4kv c4laratio c4lec c4lic c4olate c4ory c4rops c4tr c4upr c4upu ca4h ca4li. ca4rie ca4yo cab4ar
cab4ot cal2c cal3e cal4amu call4er calm4 cam3e can4ada can4d can4on. can4y caph4 car3ol car4a. car4am car4ap car4m car4n car4om car4ou cart4ie casab4
casse4 cat4a4li cata4r cav3al cav4i cco4n ccompa3 ce4ram ce4reu ce4ru ced4r cel4ia. celan4 celt4 cem4et cen2tr cern3 ces3t cete4 ch2er ch4eli ch4es.
ch4ig ch4ing ch4n ch4oll ch4ols chill4y chol4y ci2pl ci4ph ci4ze cillar4 cinde4 cir3 cise4 cit4ab cit4er ck2 cket3 clam4o clear4 clem4ent. clem4ents
climb4 cling4 clo4v co4ate co4h co4va coast3 cod4y col3ou col4ic col4in com4et con4ographi con4q con4s consign4 cop4ie cor3ner cor4al. cor4als coro4n
cots4 cou4p cous4 cov2 covet4 cow3a cow4h crap4 cre4de cred2 crib4 ctur3a cu4le cumenta4 curl4y cut4ie d2ab d2d d2ua d3get d3roo d3ule d4ass d4elai
d4elm d4emy d4eos d4eot d4eous d4eq d4iab d4icl d4ifi d4igy d4ita d4iza d4of d4onai d4orat d4out d4ras d4rena d4rob d4sh d4sl d4so d4sp dal4ou dal4y
dam4as damp4 dapt4e dar4a dar4l dare4 dark3 dat4er dd4f dd4n ddi4s de2sc de2str de4vol deaf4 deem4 deep4 del4a. dem4os deodor4 dern4iz des4o det4on
dev3as dev4il. dev4ils dg4l di4h di4son diam4i diciar4 die4tr die4v diet4a dig4n dil4et din4k dioge4 diri4 dirt4 dis2 dle4w dmi4ra do3nat do4cr doc2u
dor4m doro4 doz4e doz4y dpar4 drap4 draw4 ds4y du3p du4ne4 dubi4 duc3er duct4ib dumb4a dumb4e dump4 dust4y dusta4 dversar4 dwell4 dwif4 e2cr e2pl
e2ria e2rio e2ro. e2scr e2sp e2tr e3liz e3ly. e3rai e3real e3rec e3rus. e3talli e3y. e4cite e4citi e4dom e4duct e4gas e4legi e4leri e4loc e4nisc
e4nise e4phro e4por e4rene. e4reni e4resa e4rey e4ridi e4rip e4rive e4rivi e4roc e4row e4roy e4scin e4smi e4thes e4vi. e4vine e4vite e4viti e4wo
ea4ley ea4lise ea4sc ea4sp ea4then ead2 eak2 eal3e eal4y eald4 eap4e ear4e eart4a eart4r eart4y earth4 eas3a eas4ter. east3 eat2e eath2 eav2 eb4els
eb4it ebot4 ebt4 ec2og3 ec4ada ec4ade. ec4ades ec4alo ec4ificat ec4ifie ec4ify ec4ipe ec4lam ec4or. ec4reatio ec4rem ecame4 ecant4 ecautiona4 ecid4
ecord4 ect4ib ectiona4r ecu4ta ed2er ed2ica ed2in ed2it ed3ag ed3im ed4ali ed4als ed4ativ ed4atory ed4esta ed4ib ed4ice ed4m ed4w edev4i edur4al.
eed2e eed2in eed2ing eed2ing. eed3 eelanc4 eep2 eep4ly eepo4 eer3a ees4y eez4 ef2ere ef3i3nit ef4icit ef4ug efi4c eform4e efus4 eg2is eg3ativ eg4ac
eg4ib eg4ul egend4 egf4 egit3 egiv4 egran4 ehav3 ehears4 ei4th eis3m eiv4 ek4k el2eg el2ev el3ativ el3eb el3er el3ica el3igib el4atin. el4aw el4i.
el4ics el4ody el4oq el4ug elir4 eliv3 ellu4 em2in em3ig em3ist em4ana em4ap em4enc em4ens em4ers em4ery em4esi em4ira eme4ra. emi4lio emi4ni emind4
emoi4 emos4 emov4 empt4e en2it en3esi en3ov en4adi en4and en4eb en4evi en4i. en4if en4ip en4ius. en4oa en4r en4ur en4v en4z enag4 enam4 endur4 eneur4
enew4 eng4li enom2 ensar4 entou4 eo3v eoff4 eor4oi eot4o ep2rese ep3id ep3il ep3lic ep3u4ta ep4ale ep4ert ep4etitio ep4i. ep4oc ep4reh ep4uti epa2ra
eph4an. ephi4 epon4 epul4 eq4uis equi4l er2 er4ag er4io. erbur4 ere3w ere4r ereir4 ereq4 erg3er erg4es eriat4 ermit4 ern3s ern4ers ern4is erog4ato
ers4es ers4in ert2ed. ert4er ert4iv ert4l erth4i erti4c ery3 es2iden es3igna es4ca es4enc es4entl es4ervatio es4im es4in4 es4od es4olu es4tit es4urr
esal4 esist4e eso4nate. eso4nato espect4e est4ed estap4 esus4 et3ics et3ric et3ro. et3ua et4als et4icl et4ina et4iq et4rad et4rog et4ron et4ros et4up
eters4e eto4n eto4ric. eu4v eucha4 eun4io ev3olu ev4ans ev4erg ev4erl ev4ern ev4erto ev4or ev4y evac4 evad4 evap3 eve4la eviv4 ew2e ew4ag ex2 exam2
exot4 ey4st ez4a ez4e ezuel4a. f3ican f3ric f4amati f4ato f4eca f4ete f4ex f4icate f4icen f4ico f4ics f4uga fa2ther fab3r fab4e fac4u fag4o fai4s
fair3 fall4e fam4in far4a far4th fare4 farm4 fast4er fat4u fault4 fe4ce fe4do feinst4 feist4 femi3 fen4e fend3e ff3ing ff4is ff4s ffei4 fi4ery
ficiar4 fida4 fie4ri fill4er film4 fin4est find4 finn4i firm4e flag4e flo4re flun4 foot3 for3est for4as for4ay for4el. for4ex fors4t found4r fra4r
frig4a ft4on fto4 fu4ne full4e fur3n fuss4 fuzz4 g2es g2ic g2ly g2raphy g2raphy. g3ge g3imen g4amo g4any g4ath g4lan g4ley g4nag g4rit ga2niz gadi4
gag4a. gal4en. galve4 gam4er gar4c gar4l gar4n gar4te gardi4 gas4e gas4o gaul4 gauss4 ge4le gel4ou gendar4 geno4 geo4t gest4ib geste4 get4y ght2 gid4
gilc4 giona4r glad4ia glad4y glam4 gn4ee gn4t golf4 gome4 good3 got4c gov2 grav4i greas4 greet4 grind4 gryph4 gs4ta. gth3 gue4ril guid4a gun4s h2es
h2ic h2nic h3eas h4a4niz h4agu h4angel h4ano4 h4any h4elor. h4inea h4iu h4ode h4oge h4ta. h4tee h4ub h4umb ha4ran ha4ria had4is hael4 hair4 hake4
hal4er ham4as ham4is han4os hand4y hang4er hang4o4 hant4r hap4el. hap4er hap4l har2ac har4ter hard3e hari4t harp3e has4s hat4el hat4er haunt4 havan4
haz3a hc4h he4red he4vi hear4l hech4 hed3u hedo4 heel4y heft4 heir4 hell4er hell4i hell4y help3 heme4ri hep3 herb4ag herb4al. herd4i here3 herev4
hes4l hes4p hesh4 het2 heter4 heva4 hi4me hib2i hift4 high4 hil4e hin4y hinoc4 hirst4 his4ky his4t hit4er hiv4alr hiv4e hland4 hlet4 hlo4 hme4tic.
hmir4 hod4ol hogo4 hol3ar hom4as hom4er. hom4ers honor4 hop4r hope4 hor4it hor4os horn4y hors4ey hors4i hree4 hresh4 hrill4 hrist4y hsem4 ht2e hu4mi
hump4 hunt4e hunt4i hurch4 hys2 i2cis i2cr i2miz i2ni. i2tra i3mini i3mis i3nite. i3sat i4bis i4bun i4die i4dine i4dis i4kh i4lice i4mago i4mi.
i4mili i4na. i4nie i4num i4se. i4sph i4stom i4tat i4vr ia3le ia4lo ia4p ia4ris iabet4 ial2 ianap4 iarch4y iat4rics ib2ut ib3ert ib3li ib3ri ib4ia
ib4y ibet4 ibiot4 ibrin4 ic2ip ic4a4m ic4ah ic4ai ic4ar. ic4ara ic4hu ic4ina ic4ly ic4n ic4oc ic4otin ic4s ic4ulu ichot4 ichs4 ictim4 ictio4nari id2i
id4ean id4ga id4r ide4w idiar4 ie4dr ief4 iel4a ield4 iels4e ier4a iet4er iev2 if4ero if4lu ifor4mi ig2i4n ig2or ig2ur ig3il ig3it ig4and ig4are
ig4eno ig4ono ig4uo ig4v igot4 ik4e. ik4it ik4o. ik4u il2er il2i il4ade il4am il4eu il4oq il4ou il4ue il4ur il4v ilan4e ilap4 ild4es ild4i ilm4i
ilot4 im2i im4ers im4or. im4s im4y image4 imala4yan imar4 imenta4r imit4e in2i in4ac in4ea. in4eas in4ew in4ez in4itiv in4of in4oli in4ot ina4le
inaft4 inaw4 inca4p inife4 ink4in insur4 intem4 io4nia ioc4ri ion2 ip4eda ip4et ip4ie ip4it ip4w ippo4 ipte4 iq2ui iquor4 ir3it ir4e. ir4ide ir4iu
ir4oq ir4r ird4e iron4 irri4 irth4 is2a is2e is2ib is3ce is4itiv is4tu is4uall isemi4 ish2 ishon4 island4 ison4 iss4in ist4ib it2ic it3iga it3uat
it3ue it4ak it4ea it4eni it4eo it4if it4ish it4ist it4om ith4i ith4o. ith4os ith4u ituar4 iv4ativ iv4en. iv4ere iv4erm iv4erp iv4ia. iv4id. iv4ie
iv4il. iv4ora iv4ot4 iversa4r ix2 iz3ard iz4o. j4esty jac4a4 jaim4 jan4et. jans4e jav4e java4 javel4 jazz4 je4ro je4ru jeal4 jens4e jet4e jew4 jim4e
jimen4 jo4nas joint4 jua4 jump4 junk4i k2ab k2er k2y k3ina k3ist k4ag k4ea. k4ened k4ies k4ip k4ley k4lo k4ob k4olai k4on. k4ou k4sh k4up k4us ka4li
ka4tr ka4ya. kai4s kar4en kar4i. kat4y. kath4y katha4 ke3h ke3o ke4f ke4u kell4er ken4n ket4r kid4 kill4er kilo4 kin4em kind4er. kind4es kirst4 kla4c
ko4sh koba4 krog4 krug4 kuw4 l2it l2iz l2og l2ua l3lu l3n l3ume l3ysis l4adm l4ago l4anin l4aska. l4aza l4ce l4ec. l4emn. l4entina l4entine l4entini
l4entino l4icie l4icy l4idg l4idl l4ien. l4inde l4isl l4ius l4les. l4lit l4liz l4log l4odie l4odr l4oe. l4ologic l4omete l4onie l4onis l4oniz l4ony
l4orie l4orif l4oto l4pa l4st l4umbin l4umn. l4zb la4gh la4tent lab4ic ladesh4 lafa4 laim4 lain4 lake4 lam4enta lam4is lan4ato land4ow lar4en lar4et
lars4e lass4y lat4er lat4y lav4at lbor4 lche4 lcu4l ld4ed le4gh leaf4 lean4e lector4 left3 lem4o lementa4 len4in lent4e lere4 less4en li4tchi li4tics
li4tr lid4e lien3 liff4y lig4er lil4y lim4o. lin3ea lio4t lita4ris lk4l lk4o4 lka4 ll4erc ll4t llel4e. lli4ne lm4is lm4on. lmu4 lo4gna lo4li lo4q
lo4tha lob4a loc4ativ loch4 long4er long4es lor4ato lor4ida los4et lour3 lov4ell love4 low2 lp4y lso4 lster4 lt4ag lt4is lth3i lth3y ltur2 lu4i lu4y
luna4 ly4h ly4se lym4p lyr4i m2ag2 m2ic m3m m4ah m4alo m4arac m4azon m4bu m4eril m4eris m4erv m4i4lie m4ilt m4iology m4isp m4na m4nit m4ocrat.
m4ocratic m4ocrats m4peran m4perate m4sk m4st m4ue m4uli m4yl ma4ger. ma4go ma4gu ma4lin ma4nu. ma4ria. ma4rine. ma4riz ma4sce ma4tis ma4ya. ma4yan
macab4 mad4am mad4el mae4s maf4 mahom4 make4 mal4an mal4et mal4on mall4er mall4es man2u man4ea man4or. manda4r mang4e maris4 marl4y mase4 mass4y
math2 mb4es mb4s mbalm4 mbat4 me4thi mean4or med4al. meet4 meg4a. mel4ia mel4on melt4e mem2o4 men4ac men4u menin4 mera4r merk4 mess4y met2a met2ric
met2ric. metal4 mi4nic. mi4niq mi4tr mib4 midg4e mild4er mind4y mir4e mis3u mis4tl mist4y mith4 mma4l mma4rie mmend4e mment4e mmor4al. mo3da mo4do
mo4gl mo4ses mo4sh mod2 mon3ogr mon4ol monsi4 montan4a moo4k mor4all mor4als mor4ay mort4y mosy4 motio4nall motor4i mov4er mpa3nie mpa4rab mped4
mpel4 mphy4 mport4e mpos4ite mpove4 mpt4r mu2ni mud4g mull4er mut4e muth4 mye4 n2ab n2ag n2ef n2er n2ic n2im n2is n2ner n2tic n3act n3dler n3etr
n3gul n3m n3ni n3sit n3the n3ya n3ymo n4af n4aig n4aso n4cheri n4chest n4eca n4ek n4en. n4eta n4ezu n4fl n4ifa n4igr n4ingi n4ins n4ior. n4na n4oci
n4oi. n4omie n4omo n4opa n4opy n4osy n4ove n4scr n4sic n4sk n4tera n4ube n4uin n4uma n4uo n4ute. n4utes n4utiv n4ux n4yo na2ly na3lia na4nimi nad4al
nag4er. nal2 nan4s nar2y nar4c nas4a. naz4a naz4i. ncar4 nctuar4 nd4k nd4t ndard4 ndi4ce ndian4a. ndic4ativ ndo4t ndo4v ndog4 ne4fi ne4ra. neas4
neces4 neir4 nerd4 neu2t nevi4 nform4e ng4ie ng4is ng4z nge4rie ngel4a ni3tr nic4er nift4 niot4 nk3en nk4an nk4ins nked4 nkill4 nna4k nnap4 nneap4
nness4y no4ch no4ta noc4u nok4 nop4o4 nor4di nos4o nov3el4 nov4ic nprec4 nrea4lis nrigh4 nrul4 ns4f nsbor4 nsei4 nsid2 nsum4e nte4rit ntrol3 ntur4e
nu3tr nuar4 nur4e nut4h nvest4o nviv4 nwit4 nx3 ny4t nza4 o2mini o2na. o2nan o3lith o3stati o3tr o4dem o4dia o4gis o4gnac o4mab o4nadi o4nap o4thet
o4tis o4vit o4vu o4way oa4li oach4 oad2 oard4 oast3e oat4a oat4y ob4ay ob4b ob4ert. ob4ov obe4s obot4 obro4 oc4ah oc4c oc4ess. oc4il oc4lam oc4od
oc4ura ochest4 octor4 ocya4 od4ic od4iga od4uct. od4ucts odbur4 odec4 odel4 odom4 odym4 oe4i oed4 oente4 off4l oft4y ofun4 og4ar og4ativ og4eny og4li
og4on og4ress. ogu4 ohl4e ohol4 oid4a oign4 ois4y oise4 oj4ect. oj4ects ok4em ol2ish ol2or ol2un ol3ida ol4i4ve ol4id. ol4ids ol4ig ol4op ol4ub old2
olgo4 olo4ni olor4at olor4i om2in om3eter. om3etry om4ata om4atis om4ize. om4n om4ont oma4l omar4 omor4p omy4 on2a on3omy on3um on4ald. on4ess on4ex
on4i4k on4omer on4oph on4oth on4ov onbur4 ond4ary ondar4 onspir4 ontend4 ood3y ood4e ood4i ood4r oof4 ook2 ool3er ool4es oom4y oon4y oope4ratives
oos4en. oost3 oov4 op2er op2u op3ar op4ep op4ics op4osit opio4 opte3 or2ou or3ag or3iti or4ange or4ei or4en. or4ev or4inth. or4om orami4 ord4it
orest4r orm4is orm4y ormand4 ormi4 orow4 ort4ag orth4r os3a4l os3itiv os4ag os4ak os4er os4ic os4it. os4its osh4u oslav4 ospi4 oss4i. oss4y ost4y
ot3er. ot3ers ot4any ot4enu ot4esta ot4ono ota4ry otal4 otest4e oth2 ou4gl ou4red ou4rie ou4v oud4e ouma4 ounc4er ound4i ound4u ounda4 our3i ov4el.
ov4els ov4erb. ov4erbs ov4i. ov4ince ov4ocatio ow2e ow4ad ow4an ow4ie ow4sp oward4 own2 ox2 oxe4 p2tic p3agat p3p p3rese p3tera p4am p4aratio p4ezo
p4ids p4iso p4ith p4lig p4oli. p4reca p4ricor p4rim p4roca p4sis p4st p4uty pa2rat pa4gna pa4sh pag4e pains4 paint4 pal4ad pal4ate pal4et palm4er
pan4el4 pan4or pant4i pant4y. pap4u par2a par4ap par4i. pard4y pastor4 pav4el pe3rie pe4rei pe4riu peat4 ped4ig pel4v pen4anc pen4dl pep4e peri4st
pes4k pet4io pet4ri ph4ani ph4ec ph4et. ph4ets ph4ew ph4ist. ph4ite pherd4 pian4o pic4ad pic4u pin4ey pinte4 piqu4 piv4 pla4ya plan3e plant4e plate4
plena4 pleth4 plin4 plod4 plumb4 plump4 po4ther poet4 point3 pol2y pola4ris pomp4o poor4 pop2 pop4l port4iv port4y post4ers postur4 ppar4e pra4k
pre4co pre4r pre4sc preb4 pref4ac prej3 prem4is prep4osi prim4er. prin4k print4 pris2 pro4sc prof2it pros2e psy4 ptom4 ptroll4 ptur4 pu4tr pump4
punt4e pur4es put4er pyth4i q4ued q4uerr q4ui4ta q4uiti q4uity q4uor qae4 quad2r quad3 r2er r3mu r3nic r3rh r4ab. r4abes r4abic. r4abis r4acl r4anny
r4atho r4co r4cu r4egon. r4ems r4enea r4esq r4gery r4gic r4izer r4kles r4nish r4old r4onar r4onat r4oner r4phis r4res r4sp r4tic r4usc r4yla rac4is
rad4y radbur4 rador4 raf4f ral2 ral4o ram4os rank4l raok4 rap4id. raph4a rar2 ras4a rass4y rat4i. rat4ig rationa4le rato4 rau4l raught4y rav2el
rav4i. raz4a rb4alis rb4ly rbor4i rc4t rcent4a rcentena4 rchest4e rcot4 rcum4 rd4ed rd4ians rd4n rdil4 re2str re3o re4rea re4ru re4sch re4ston re4tis
ream2 reb4el. rec4ol rel4iq rel4is rem4ac rem4ora remu4 ren4ali rent4l rep2rese report4 rerog4 res3on res4pi ress4ib rest4er rest4in ret4eri ret4t
reup4 rform4e rfum4 rg2er rg4est rg4ing rg4m rgar4e rgh4i rgin4al. rgin4all rgue4 ri4tr ri4vera rib4an rich4a rich4i rict4e rid4er rig2i rim4ete
rin4y ring4y rio4n rior4e riph4 rit4ag rit4ai rith4 riv2e riv3i4 riv4u riv4y rivet4 rk4er rk4ing rk4is rk4la rk4ly rk4y rket4e rl4er rles4ton rloc4u
rm3ers rma4g rmio4 rmo4s rn4in rn4ize rn4t rnel4 ro2na ro3ke ro4cr ro4ma ro4pu rob4in rob4l roblem4 rog4eno rog4er ron4ie ron4og ron4ologi rong4
ront4ag root4 ros4en. round4er rout4e rov3en rov4a rov4os rpret4e rra4g rrant4i rrep4a rriv4 rror4 rs3ib rs4b rs4f rsac4 rse4s rse4v rst4h rt2ed.
rt2er. rt2ing. rt3ed rt3ing rt4abi rt4est rt4ib rt4ist. rt4istr rt4ists rtend4 rtiar4 rtuar4 rtz4 ruar4 rub4en. ruin4 ruit4y rul4er runch4 rust4y
ruth4i ruti4 rv2ing rv4ab rv4it rviv3 s2ab s2ap s2er. s2es s2l s2m s2tic s3cul s3per s4act s4atl s4ened s4enin s4ern s4ery s4hia s4iest s4ilis s4inf
s4ited s4man s4ophe s4ophy s4opo s4pas s4peo s4sic s4tily s4tler s4yp sa4cro. sa4h sa4lie sach4i saf4er sail3 sal4ad sal4ah sal4ar sala4 sali4s
salt4y san4at sand4y sapa4 sar4a. sar4ac sar4at sar4s sark4 sat3u sat4e sat4in4 sat4o. sav4i sband4 scal4y scav4 sce4ra. scet4 schie4 scle4 screp4
se3me se4ric se4rou se4ru sec3o sed4e seg4r self3 sell3e sely4 semar4 sen4eg send4 sep2a serv3e sess4e sev3en sform4e sh2e sh2y sh4es sh4l sh4n sh4w
shad3 shak4i shank4 shar4o sharp3 shil4l short2 si4diz si4sa si4tis sian4 siem4 sift4 silt4 sim4e skat4er skel4 sky4 slal4 smell4 smiss4a snip4
so4nates soc4rate sod4o soft3 sol3d sol4om son4if son4y sp4y spa4ces. span4i spec4u spio4 spring4 squall4 sri4 ss3n ss3w ss4c ss4o4v ssal4 ssing4
ssur3 st4est st4hu st4ibi st4w stall4e stat3u ste3re ste4le steg4 still4ery stir4 stom3a stom4e stom4ize ston4y stow4 stroll4 stuar4 su4pe su4sh
su4tr sub2 subi4 suf4f suit4 sun4y surf4e sweat4 swoll4 syd4 syn2 syr4a syr4u t2ed. t2te t2tl t2w t3ess. t3itiv t3n t3rim t4ala t4ald t4amu t4angu
t4iro t4osp t4ragr t4rick t4sa t4sh t4so t4sv t4ta t4up. t4urgy t4ym t4zg t4zr ta4gon. ta4pl ta4rant ta4ro. ta4ru tab4ar tac4o. tac4os taf4a taff4e
tain4o tal4t talk4 tanag4 tap4r tar2 tart4er tast4y tchest4 te4roo te4sv team4 tector4 tel2e ten3ant ten4et teor4i teph4e th2er th3yl th4e4te th4el.
th4ens th4m th4o4li th4ologic th4om th4ov the4se thea4te there2 thing4 tho4s ti3sa ti3tl ti4ch ti4ma ti4sl ti4tr tica4r tid4a tim4ot timo4 tin2u
ting4y tion4i tir4eless. tir4es tist4r tland4 tle4b to4led to4yo tolk4 tor4ativ tor4iz toste4 tra4ces trem4i trend4 tri4ce tri4y trib2 tring4er
tro3sp trop4olis tsel4li tsid4 tsu4 tt4he tte4v tton4 tu4bu tua4g tud4ie tur4is twi4l tyl4ist. u2nic u2nif u2nit u2niv u3dit u3mera u3mu u3rity u3sic
u3tic u4cr u4fi u4na. u4nani u4ni. u4niq u4nisti u4nix u4no. u4ric u4shid u4ve u4ze ua4rana uad2 uar4te uard4ian uat4u ubma4 uc4at. uch4y uchan4
uciar4 ud3er ud3y ud4is ud4iu ue4re ue4rie ue4ry uff3y uff4ine ug2ge ug4in ugab4 ugar4 ugh4e uian4 uilt4 uir4y uit4e uiv4 uiz4 uk4as uku4 ul4ia.
ul4ie. ul4iet. ul4v ular4 uler4 ulti2 ulys4 um4er. um4n umba4 ump3y un4of unc4t unconfor4 unerr4 ung4y unit4e unsel4 unt4ab upid4 upport4 upt4e
upt4ib ur2ag ur4di ur4ou ur4ug ur4yi urn4ar urno4 uron4 urs4er urst4 urt4r us3y us4al. us4all usco4 ush2 usurp4 ut4est ut4l ut4of ut4z uti3liz
utist4a uyan4 uz4i v2alen v2er. v2ery v2iden v2it v3enu v3iga v3ing v3ior4 v4ata v4enp v4eren v4eret v4eth v4i4liz v4idl v4ist. v4ists v4ole v4olo
va2ria va4niz va4ries vail4 vain4 val3o val3u val4et var4s vault4 ve4di ve4ga. ve4h ve4me ve4roni ve4w veg3 vege4 vein4 vel2o vel4l ven4om vi4ki
vi4sas vicar4 vict4u vid4eo. vid4er vin4eg vir4e vis2it viv4is viz4 vlad4 vol4a vom4 vow4 w2er w4asa w4et w4st w4y. wa4ge wag4n waiv4 wald4e wall4er
walth4 wan4a warm4e wart4y wast4a wav4y wbur4 wcom4 weap4 wed4i week4 ween4t weet3 weinst4 weld4e wemb4 wend4y weng4 werfu4 west3e west4i what4 when4
where2 wheth4 which4 whip4 whom4 whor4 wid2 wide4s wie4n wig4 wilk4 win4o wind4a wind4y wing4e wise4 wist4e with2 wiv4 wk4e wk4i wl3er wn4i wom2
wors4e wrin4k writ3 ws4e ws4w wyo4 x2a x2e x2i x2u xa4me xan4 xav4 xe4g xe4ro xec4uto xen4o xhibit4o xhil4 xpand4 xpe3d xport4e xquis4ite. xt4b xt4ed
xu4b y2d y4lo y4me yan4og yc4er ycott4 yem4 ygen4 yl3l yl4ish ylam4 ymbol4 yn4ol yok4 yon4k yop4a young4 yph4i4 yprod4 yr2ia yr4ant yr4el yr4il.
yri4d ystand4 ystem3 ytell4 yzs4 z2er z4ab z4akh. z4aru z4ib z4im z4is z4iz z4zf za4k zach4 zar4a. zard4 zeal4o zech4 zo4p zpat4`,
};

/* The CMU Pronouncing Dictionary:

   Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.

   Redistribution and use in source and binary forms, with or without
   modification, are permitted provided that the following conditions
   are met:

   1. Redistributions of source code must retain the above copyright
      notice, this list of conditions and the following disclaimer.
      The contents of this file are deemed to be source code.

   2. Redistributions in binary form must reproduce the above copyright
      notice, this list of conditions and the following disclaimer in
      the documentation and/or other materials provided with the
      distribution.

   This work was supported in part by funding from the Defense Advanced
   Research Projects Agency, the Office of Naval Research and the National
   Science Foundation of the United States of America, and by member
   companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge
   the contributions of many volunteers to the expansion and improvement of
   this dictionary.

   THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY ``AS IS'' AND
   ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
   THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
   PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY
   NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
   SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
   LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
   DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
   THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
   (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
   OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE. */
