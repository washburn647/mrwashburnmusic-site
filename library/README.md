# Music Library (`/library/`)

Recordings for students and families to listen to, on shelves. Every one is free to use on a
public site: **both** the piece and the performance are public domain, CC0, or CC BY-SA.

- `library.json`: the shelves, then the tracks (`file`, `title`, `composer`, `by` (who plays),
  `license`, `source` (the page it came from, which the credit links to), `era`, `shelves`, `secs`).
- `audio/`: the files, served by byte range through the Worker (`CLIPS` in `worker/index.js`), so
  long pieces can be skipped through on iPads.
- The page shows each track's credit while it plays.
- A recording this device hasn't heard yet has a red dot on its play button, until 30 seconds of it
  have played (half, for one under a minute; skipping ahead doesn't count). Every recording can be
  starred, on its card or in the player. "Starred" and "Not heard yet" lead the shelf buttons while
  they have something in them. Both lists stay in that browser (`mine.js`: `library.heard` and
  `library.stars` in localStorage) and are never sent. They go by a track's `id`, so never change
  the `id` of a published track.
- Kyle edits the library in the studio (`/studio/library/`): shelves (name, color, order), and
  each track's credit, shelves and place in line; he takes tracks away and puts them back, and
  adds recordings by uploading an MP3. "Publish to site" puts it on the page right away
  (`/api/live/library.json`, checked by `clean.js`; uploads at `/api/live/library/<id>.mp3`), and
  the page reads that ahead of `library.json`. Run `python tools/pull_live.py` before changing
  `library.json` here: it brings the published list and its uploads into the repo.

## New recordings, waiting for Kyle

`new.json` holds recordings added to the repo that aren't published yet (same shape as
`library.json`'s tracks, their audio in `audio/`). The studio lists them under New, where Kyle
listens, taps Add and publishes. The public page doesn't show them before that. Once they're
published, the nightly backup moves them from `new.json` into `library.json`.

## The musicians over the player

While a recording plays, the ones playing it pop up over the bar (`stage.js`): Musician Maker's
animals with real instruments, a pianist, a string quartet, an orchestra with its conductor. They
bow, blow and strike on the recording's own notes, rest when it's paused, and duck down when
another starts. With reduced motion they stand still.

The two buttons at the top pick animals or stick figures. It starts as the side picked on the
homepage (Kids or Grown-ups) and is kept on the device. Tapping a musician opens a card about the
instrument, linked to its exhibit in the museum; taps between them go through to the list.

- `ensembles.js`: who plays on each recording (`TRACKS`), from its credit and what the piece is
  scored for. A recording not listed there is read from its "Played by" in the studio (`guess`):
  "Someone, cello, and Someone, piano", "Berlin Philharmonic Orchestra", "... String Quartet".
  One that names nobody it knows gets a gramophone.
- `players.js`: the animals. Each instrument's drawing, who plays it and how it moves.
- `figures.js`: the same parts as stick figures. A new part goes in both; `parts.js` is what they share.
  The Old Time Corner's jam uses them too (`oldtime/figures.js`, with `figure()`'s `def` for its
  plucked bass and dulcimer), so check it after changing a figure.
- `about.js`: the card. Its words are the museum's (with Kyle's published changes), except for the
  few players the museum has no exhibit of.
- `moves/<track id>.json`: the beats, louds and notes they move to, measured ahead of time by
  `tools/library_moves.py` (the page never touches the sound, so it still plays with the screen
  locked). After adding recordings, run it (`pip install librosa`) and commit what it writes;
  until then they keep a steady beat.

## Adding a recording

1. Check both layers. The piece: in the US, published before 1931 (or traditional). The
   performance: public domain (US government bands, US records published before 1926, Musopen's
   releases), CC0, or CC BY / BY-SA. No NC or ND licenses, no unknown performers.
2. Listen to all of it. Every vocal record gets a lyric check: many records from 1900 to 1925
   have minstrel or racist material.
3. Keep the source and its license note (Kyle's `music-library` folder has one `.license.txt`
   per file).
4. Make the web file: loudness to -18 LUFS (two-pass, linear, so the music keeps its louds and
   softs), then MP3 VBR (`-q:a 5` stereo, `-q:a 6` for mono sources), no tags:

       ffmpeg -i in.ogg -af loudnorm=I=-18:TP=-1.5:LRA=20:print_format=json -f null -
       ffmpeg -i in.ogg -map 0:a:0 -map_metadata -1 \
         -af "loudnorm=I=-18:TP=-1.5:LRA=20:linear=true:measured_I=…:measured_TP=…:measured_LRA=…:measured_thresh=…:offset=…,aresample=44100" \
         -ac 2 -q:a 5 -codec:a libmp3lame audio/<id>.mp3

5. Add it in the studio (+ Recording), fill in its credit, put it on a shelf, and publish. Or
   add it to `new.json` with its `secs` and one or more shelves.
6. Run `python tools/library_moves.py` for the musicians, and give it a lineup in `ensembles.js`
   if its "Played by" doesn't say enough.

Changes from the sources: format and volume only (CC BY-SA files stay under their license).
Three Carnival of the Animals movements (`saint-saens-lions-march`, `-fossils`, `-finale`) were cut from the
[whole recording](https://www.ibiblio.org/pandora/vorbis/2_pianos/pan116e/) with a short fade.

## The recordings

| File | Title | Composer | Played by | License | Source |
|---|---|---|---|---|---|
| `sousa-high-school-cadets.mp3` | The High School Cadets | John Philip Sousa | United States Marine Band | public domain | [source](https://commons.wikimedia.org/wiki/File:Sousa_The_High_School_Cadets_United_States_Marine_Band.ogg) |
| `sousa-stars-and-stripes-forever.mp3` | The Stars and Stripes Forever | John Philip Sousa | United States Marine Band | public domain | [source](https://commons.wikimedia.org/wiki/File:Sousa%27s_%22The_Stars_and_Stripes_Forever%22_-_United_States_Marine_Band_(2017).ogg) |
| `sousa-washington-post.mp3` | The Washington Post | John Philip Sousa | United States Marine Band | public domain | [source](https://commons.wikimedia.org/wiki/File:Sousa%27s_%22The_Washington_Post%22_-_United_States_Marine_Band_(2017).ogg) |
| `sousa-liberty-bell.mp3` | The Liberty Bell | John Philip Sousa | United States Marine Band | public domain | [source](https://commons.wikimedia.org/wiki/File:Sousa_The_Liberty_Bell_United_States_Marine_Band.ogg) |
| `sousa-semper-fidelis.mp3` | Semper Fidelis | John Philip Sousa | United States Marine Band | public domain | [source](https://commons.wikimedia.org/wiki/File:Sousa%27s_%22Semper_Fidelis%22_-_United_States_Marine_Band_(2016).ogg) |
| `sousa-el-capitan.mp3` | El Capitan | John Philip Sousa | United States Marine Band | public domain | [source](https://commons.wikimedia.org/wiki/File:Sousa%27s_%22El_Capitan%22_-_United_States_Marine_Band_(2017).ogg) |
| `bach-goldberg-aria.mp3` | Goldberg Variations: Aria | Johann Sebastian Bach | Kimiko Ishizaka, piano | CC0 | [source](https://archive.org/details/The_Open_Goldberg_Variations-11823) |
| `bach-goldberg-var-1.mp3` | Goldberg Variations: Variation 1 | Johann Sebastian Bach | Kimiko Ishizaka, piano | CC0 | [source](https://archive.org/details/The_Open_Goldberg_Variations-11823) |
| `bach-goldberg-var-5.mp3` | Goldberg Variations: Variation 5 | Johann Sebastian Bach | Kimiko Ishizaka, piano | CC0 | [source](https://archive.org/details/The_Open_Goldberg_Variations-11823) |
| `bach-wtc1-prelude-c-major.mp3` | Prelude in C Major | Johann Sebastian Bach | Kimiko Ishizaka, piano | CC0 | [source](https://commons.wikimedia.org/wiki/File:Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier,_Book_1_-_01_Prelude_No._1_in_C_major,_BWV_846.ogg) |
| `bach-brandenburg-3-adagio.mp3` | Brandenburg Concerto No. 3: Adagio | Johann Sebastian Bach | Advent Chamber Orchestra | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Bach_-_Brandenburg_Concerto_No._3_-_2._Adagio.ogg) |
| `mozart-eine-kleine-nachtmusik-1.mp3` | Eine kleine Nachtmusik | Wolfgang Amadeus Mozart | Advent Chamber Orchestra | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Mozart_-_Eine_kleine_Nachtmusik_-_1._Allegro.ogg) |
| `vivaldi-spring-1.mp3` | Spring, from The Four Seasons: I | Antonio Vivaldi | John Harrison, violin, with the Wichita State University Chamber Players | CC BY-SA 4.0 | [source](https://commons.wikimedia.org/wiki/File:Vivaldi_-_Four_Seasons_1_Spring_mvt_1_Allegro_-_John_Harrison_violin.oga) |
| `vivaldi-spring-3.mp3` | Spring, from The Four Seasons: III | Antonio Vivaldi | John Harrison, violin, with the Wichita State University Chamber Players | CC BY-SA 4.0 | [source](https://commons.wikimedia.org/wiki/File:Vivaldi_-_Four_Seasons_1_Spring_mvt_3_Allegro_-_John_Harrison_violin.oga) |
| `vivaldi-winter-2.mp3` | Winter, from The Four Seasons: II | Antonio Vivaldi | John Harrison, violin, with the Wichita State University Chamber Players | CC BY-SA 4.0 | [source](https://commons.wikimedia.org/wiki/File:11_-_Vivaldi_Winter_mvt_2_Largo_-_John_Harrison_violin.ogg) |
| `vivaldi-winter-3.mp3` | Winter, from The Four Seasons: III | Antonio Vivaldi | John Harrison, violin, with the Wichita State University Chamber Players | CC BY-SA 4.0 | [source](https://commons.wikimedia.org/wiki/File:12_-_Vivaldi_Winter_mvt_3_Allegro_-_John_Harrison_violin.ogg) |
| `grieg-hall-of-the-mountain-king.mp3` | In the Hall of the Mountain King | Edvard Grieg | Musopen Symphony Orchestra | public domain | [source](https://commons.wikimedia.org/wiki/File:Musopen_-_In_the_Hall_Of_The_Mountain_King.ogg) |
| `beethoven-symphony-5-4.mp3` | Symphony No. 5: Finale | Ludwig van Beethoven | Skidmore College Orchestra | public domain | [source](https://commons.wikimedia.org/wiki/File:Ludwig_van_Beethoven_-_symphony_no._5_in_c_minor,_op._67_-_iv._allegro.ogg) |
| `saint-saens-tortues.mp3` | Tortoises, from The Carnival of the Animals | Camille Saint-Saëns | Advent Chamber Orchestra | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_04_Tortues.ogg) |
| `saint-saens-elephant.mp3` | The Elephant, from The Carnival of the Animals | Camille Saint-Saëns | Advent Chamber Orchestra | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_05_L%27%C3%89l%C3%A9phant.ogg) |
| `saint-saens-aquarium.mp3` | Aquarium, from The Carnival of the Animals | Camille Saint-Saëns | Advent Chamber Orchestra | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_07_Aquarium.ogg) |
| `offenbach-genevieve-galop.mp3` | Galop, from Geneviève de Brabant | Jacques Offenbach | United States Marine Band | public domain | [source](https://commons.wikimedia.org/wiki/File:Galop_from_Genevieve_de_Brabant_-_transcribed_by_J._R._Bourgeois_-_U.S._Marine_Band.ogg) |
| `joplin-pleasant-moments.mp3` | Pleasant Moments | Scott Joplin | Scott Joplin, piano roll (1916) | public domain | [source](https://commons.wikimedia.org/wiki/File:Pleasant_Moments_Piano_Roll.ogg) |
| `wpa-mazurka-harmonica.mp3` | Mazurka | Traditional | Aaron Morgan, harmonica (1939) | public domain | [source](https://commons.wikimedia.org/wiki/File:Northern_California_Folk_Music_-_Mazurka.oga) |
| `grieg-peer-gynt-morning.mp3` | Morning Mood | Edvard Grieg | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `grieg-peer-gynt-anitras-dance.mp3` | Anitra's Dance | Edvard Grieg | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `grieg-peer-gynt-aases-death.mp3` | The Death of Åse | Edvard Grieg | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `smetana-vltava.mp3` | The Moldau | Bedřich Smetana | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `mendelssohn-hebrides.mp3` | Fingal's Cave | Felix Mendelssohn | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `mendelssohn-italian-4-saltarello.mp3` | Italian Symphony: Saltarello | Felix Mendelssohn | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `mozart-magic-flute-overture.mp3` | The Magic Flute: Overture | Wolfgang Amadeus Mozart | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `mozart-marriage-of-figaro-overture.mp3` | The Marriage of Figaro: Overture | Wolfgang Amadeus Mozart | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `mozart-symphony-40-1.mp3` | Symphony No. 40: I | Wolfgang Amadeus Mozart | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `haydn-lark-quartet-1.mp3` | The Lark Quartet: I | Joseph Haydn | Musopen String Quartet | public domain | [source](https://archive.org/details/musopen-dvd) |
| `haydn-lark-quartet-4.mp3` | The Lark Quartet: Finale | Joseph Haydn | Musopen String Quartet | public domain | [source](https://archive.org/details/musopen-dvd) |
| `dvorak-american-quartet-1.mp3` | American Quartet: I | Antonín Dvořák | Musopen String Quartet | public domain | [source](https://archive.org/details/musopen-dvd) |
| `dvorak-american-quartet-3.mp3` | American Quartet: III | Antonín Dvořák | Musopen String Quartet | public domain | [source](https://archive.org/details/musopen-dvd) |
| `borodin-steppes-of-central-asia.mp3` | In the Steppes of Central Asia | Alexander Borodin | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `rimsky-korsakov-russian-easter-overture.mp3` | Russian Easter Festival Overture | Nikolai Rimsky-Korsakov | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `brahms-symphony-3-3.mp3` | Symphony No. 3: III | Johannes Brahms | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `brahms-symphony-4-3.mp3` | Symphony No. 4: III | Johannes Brahms | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `beethoven-egmont-overture.mp3` | Egmont Overture | Ludwig van Beethoven | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `beethoven-eroica-3-scherzo.mp3` | Eroica Symphony: Scherzo | Ludwig van Beethoven | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `tchaikovsky-symphony-6-2-five-four.mp3` | Symphony No. 6: Waltz in Five | Pyotr Ilyich Tchaikovsky | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `tchaikovsky-symphony-6-3-march.mp3` | Symphony No. 6: March | Pyotr Ilyich Tchaikovsky | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/musopen-dvd) |
| `bach-wtc1-prelude-c-minor.mp3` | Prelude in C Minor | Johann Sebastian Bach | Kimiko Ishizaka, piano | public domain | [source](https://archive.org/details/bach-well-tempered-clavier-book-1) |
| `bach-wtc1-fugue-c-minor.mp3` | Fugue in C Minor | Johann Sebastian Bach | Kimiko Ishizaka, piano | public domain | [source](https://archive.org/details/bach-well-tempered-clavier-book-1) |
| `saint-saens-swan-kindler-1916.mp3` | The Swan | Camille Saint-Saëns | Hans Kindler, cello, and Rosario Bourdon, piano (1916) | public domain | [source](https://archive.org/details/78_le-cygne-the-swan_hans-kindler-rosario-bourdon-saint-saens_gbia0177143a) |
| `dvorak-songs-my-mother-kreisler-1916.mp3` | Songs My Mother Taught Me | Antonín Dvořák | Fritz Kreisler, violin, and Carl Lamson, piano (1916) | public domain | [source](https://archive.org/details/78_songs-my-mother-taught-me_fritz-kreisler-dvorak-kreisler-carl-lamson_gbia0016601a) |
| `arkansaw-traveler-gilliland-robertson-1922.mp3` | Arkansaw Traveler | Traditional | Henry Gilliland and Eck Robertson, fiddles (1922) | public domain | [source](https://archive.org/details/Gilliland_and_Robertson-Arkansaw_Traveler) |
| `oliver-chattanooga-stomp-1923.mp3` | Chattanooga Stomp | King Oliver and Alphonse Picou | King Oliver's Jazz Band, with Louis Armstrong (1923) | public domain | [source](https://archive.org/details/king-olivers-jazz-band-chattanooga-stomp-shimmy-one-step-columbia-13003-d-81300-) |
| `wolverines-riverboat-shuffle-1924.mp3` | Riverboat Shuffle | Hoagy Carmichael | The Wolverines, with Bix Beiderbecke (1924) | public domain | [source](https://archive.org/details/78_riverbeat-shuffle_wolverine-orchestra-carmichael_gbia0009181a) |
| `morton-shreveport-stomp-1924.mp3` | Shreveport Stomp | Jelly Roll Morton | Jelly Roll Morton, piano (1924) | public domain | [source](https://archive.org/details/shreveport-stomp-jelly-roll-morton-1924) |
| `saint-saens-lions-march.mp3` | The Lion, from The Carnival of the Animals | Camille Saint-Saëns | Neal O'Doan, piano, and Nancy O'Doan, piano, with the Seattle Youth Symphony | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_01_Introduction_et_marche_royale_du_lion.ogg) |
| `saint-saens-hens-and-roosters.mp3` | Hens and Roosters, from The Carnival of the Animals | Camille Saint-Saëns | Neal O'Doan, piano, and Nancy O'Doan, piano, with the Seattle Youth Symphony | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_02_Poules_et_coqs.ogg) |
| `saint-saens-kangaroos.mp3` | Kangaroos, from The Carnival of the Animals | Camille Saint-Saëns | Neal O'Doan, piano, and Nancy O'Doan, piano, with the Seattle Youth Symphony | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_06_Kangourous.ogg) |
| `saint-saens-aviary.mp3` | The Aviary, from The Carnival of the Animals | Camille Saint-Saëns | Neal O'Doan, piano, and Nancy O'Doan, piano, with the Seattle Youth Symphony | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_10_Voli%C3%A8re.ogg) |
| `saint-saens-fossils.mp3` | Fossils, from The Carnival of the Animals | Camille Saint-Saëns | Neal O'Doan, piano, and Nancy O'Doan, piano, with the Seattle Youth Symphony | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_12_Fossiles.ogg) |
| `saint-saens-finale.mp3` | Finale, from The Carnival of the Animals | Camille Saint-Saëns | Neal O'Doan, piano, and Nancy O'Doan, piano, with the Seattle Youth Symphony | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Saint-Saens_-_The_Carnival_of_the_Animals_-_14_Final.ogg) |
| `mendelssohn-scottish-2.mp3` | Scottish Symphony: Scherzo | Felix Mendelssohn | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/MusopenCollectionAsFlac) |
| `mendelssohn-italian-1.mp3` | Italian Symphony: I | Felix Mendelssohn | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/MusopenCollectionAsFlac) |
| `beethoven-coriolan-overture.mp3` | Coriolan Overture | Ludwig van Beethoven | Musopen Symphony Orchestra | public domain | [source](https://archive.org/details/MusopenCollectionAsFlac) |
| `dvorak-american-quartet-4.mp3` | American Quartet: Finale | Antonín Dvořák | Musopen String Quartet | public domain | [source](https://archive.org/details/MusopenCollectionAsFlac) |
| `haydn-lark-quartet-2.mp3` | The Lark Quartet: II | Joseph Haydn | Musopen String Quartet | public domain | [source](https://archive.org/details/MusopenCollectionAsFlac) |
| `borodin-nocturne.mp3` | String Quartet No. 2: Nocturne | Alexander Borodin | Musopen String Quartet | public domain | [source](https://archive.org/details/MusopenCollectionAsFlac) |
| `chaminade-concertino.mp3` | Concertino for Flute | Cécile Chaminade | Alex Murray, flute, and Martha Goldstein, piano | CC BY-SA 2.0 | [source](https://commons.wikimedia.org/wiki/File:Chaminade_-_Concertino.ogg) |
| `joplin-maple-leaf-rag-1906.mp3` | Maple Leaf Rag | Scott Joplin | United States Marine Band (1906) | public domain | [source](https://commons.wikimedia.org/wiki/File:1906_-_Scott_Joplin's_Maple_Leaf_Rag_(1899)_played_by_the_United_States_Marine_Band.ogg) |
| `gershwin-rhapsody-1924.mp3` | Rhapsody in Blue | George Gershwin | Paul Whiteman and His Concert Orchestra, with George Gershwin, piano (1924) | public domain | [source](https://archive.org/details/1st-recording-of-rhapsody-in-blue-paul-whiteman-and-his-concert-orchestra-g) |
| `fisk-swing-low-1909.mp3` | Swing Low, Sweet Chariot | Traditional | Fisk University Jubilee Singers (1909) | public domain | [source](https://archive.org/details/loc-jukebox-128141-swing-low-sweet-chariot) |
| `fisk-balm-in-gilead-1909.mp3` | There Is a Balm in Gilead | Traditional | Fisk University Jubilee Singers (1909) | public domain | [source](https://archive.org/details/loc-jukebox-128181-there-is-a-balm-in-gilead) |
| `tuskegee-go-down-moses-1914.mp3` | Go Down, Moses | Traditional | Tuskegee Institute Singers (1914) | public domain | [source](https://archive.org/details/loc-jukebox-11026-go-down-moses) |
