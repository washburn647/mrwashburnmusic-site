"""Build the shared instrument samples in assets/sounds/ from the source libraries.

  python tools/build_sounds.py VSCO_DIR PIANO_DIR [DRUMS_DIR] [--guitar DIR] [--banjo DIR] [--ebass SF2] [--freepats DIR] [--sax DIR] [--cello DIR] [--vcsl DIR] [--fluid SF2] [--snap FLAC] [--dulcimer DIR] [--piano-layers V=DIR,...] [--layers] [--only NAME,NAME]

VSCO_DIR   a clone of https://github.com/sgossner/VSCO-2-CE (CC0)
PIANO_DIR  the audio/ folder of the npm package @audio-samples/piano-mp3-velocity10
           (Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0)
DRUMS_DIR  salamanderDrumkit.tar.bz2 unpacked, from https://archive.org/details/SalamanderDrumkit
           (Salamander Drumkit by Alexander Holm, CC BY-SA 3.0): the drum kit, kit-*. Its OH/
           folder is what's used; a flat folder of those files (wav or flac) works too
           (--only kit-kick,… builds just those; the other folders aren't opened then)
--guitar   the samples/ folder of FreePats' Spanish Classical Guitar (SFZ+FLAC), from
           https://freepats.zenvoid.org/Guitar/acoustic-guitar.html (CC0)
--banjo    the samples/ folder of the FlameStudios Kay 5-String Banjo SFZ, from
           https://github.com/sfzinstruments/FlameStudios.Kay5StringBanjo (GNU GPL v3 or later);
           only the hard_* files of strings 1-4 are used, so those are all it needs
--ebass    FS Ibanez Electric Bass Guitar.sf2, from FS_Ibanez_Electric_Bass_GuitarSF.tar.bz2 at
           https://archive.org/details/flame-studios-gpl-samples (FlameStudios, GNU GPL v3 or
           later); the loudest velocity layer of each note is used
--freepats a folder holding these FreePats sound banks (all CC0), unpacked, from
           https://freepats.zenvoid.org/: EGuitarFSBS-clean bridge small (SFZ+FLAC), FM-Piano1
           (SFZ+FLAC), SweepPad, SynthSquare, LatelyBass (SFZ+FLAC), DrawbarOrganEmulation (SFZ),
           Ukulele (SFZ+FLAC) and Kalimba (SFZ)
--sax      FreePats' Tenor Saxophone (SFZ+FLAC), unpacked, from
           https://freepats.zenvoid.org/Reed/saxophone.html (CC0)
--cello    a clone of https://github.com/sfzinstruments/karoryfer-bigcat.cello (Karoryfer x
           bigcat cello, CC0): the solo cello, bowed and plucked
--vcsl     a clone of https://github.com/sgossner/VCSL (Versilian Community Sample Library, CC0):
           the harpsichord, its lute stop and the harmonica
--fluid    FluidR3_GM.sf2, from Debian's fluid-soundfont-gm package (Fluid R3 by Frank Wen, MIT):
           the hammered dulcimer; and the claps in BODY
--snap     perc_snap.flac, from Debian's sonic-pi-samples package (a finger snap by SoundCollectah,
           https://freesound.org/people/SoundCollectah/sounds/109400/, CC0): snap in BODY
--dulcimer a folder of the mountain dulcimer's notes, A3.mp3, Gb4.mp3 and so on: Jeff Rocchio's
           Mountain Dulcimer soundfont (public domain on
           https://www.polyphone.io/en/soundfonts/plucked-strings/455-mountain-dulcimer-experimental),
           as played note by note at https://michaeleskin.com/abctools/soundfonts/mds_1/
--piano-layers  the softer and harder piano layers, as VELOCITY=DIR pairs separated by commas,
           each DIR the audio/ folder of @audio-samples/piano-mp3-velocityVELOCITY
           (e.g. 3=p3/audio,7=p7/audio,14=p14/audio)
--layers   also build the extra dynamic levels and alternate hits of LAYERED and HIT_LAYERS
           (the museum plays them; every other page keeps using the main file)
--layers-only  build only those, leaving every main file as it is

Needs ffmpeg and numpy. Every sample is checked with a pitch detector: the file name's
octave is corrected when the source counts octaves differently, and the measured tuning
is kept in the index so the player can correct it (not for the piano, which is
stretch tuned on purpose). A note a semitone off its name is relabelled. Writes one mono mp3 per sample and
assets/sounds/index.json, keeping any voices already listed there.
"""

import glob
import json
import os
import re
import subprocess
import sys

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

# name: label, source, glob, layers (first one present wins per note),
#       seconds kept, release (s, used by the player), even (match loudness across notes)
PITCHED = {
    'piano': ('Piano', 'piano', '*.mp3', [''], None, 0.25, False),
    'violins': ('Violins', 'vsco', 'Strings/Violin Section/susVib/*.wav', ['v2', 'v1'], 4, 0.3, True),
    'violas': ('Violas', 'vsco', 'Strings/Viola Section/susvib/*.wav', ['v2', 'v1'], 4, 0.3, True),
    'cellos': ('Cellos', 'vsco', 'Strings/Cello Section/susvib/*.wav', ['v3', 'v1'], 4, 0.3, True),
    'bass': ('Double bass', 'vsco', 'Strings/Solo Contrabass/SusVib/*.wav', ['v3', 'v1'], 4, 0.3, True),
    'pizzicato': ('Pizzicato strings', 'vsco', 'Strings/Violin Section/Pizz/*rr1.wav', ['v2', 'v1'], 1.5, 0.15, True),
    'cello-pizz': ('Cello pizzicato', 'vsco', 'Strings/Cello Section/pizzT/*RR1.wav', ['v2', 'v1'], 2, 0.15, True),
    'harp': ('Harp', 'vsco', 'Strings/Harp/*.wav', [''], 3.5, 0.3, True),
    'flute': ('Flute', 'vsco', 'Woodwinds/Flute/susNV/*.wav', ['v3', 'v2', 'v1'], 4, 0.15, True),
    'oboe': ('Oboe', 'vsco', 'Woodwinds/Oboe/Sus/*.wav', ['v3', 'v1'], 4, 0.15, True),
    'clarinet': ('Clarinet', 'vsco', 'Woodwinds/Clarinet/susLong/*.wav', ['v2', 'v3', 'v1'], 4, 0.15, True),
    'bassoon': ('Bassoon', 'vsco', 'Woodwinds/Bassoon/sus/*.wav', ['v2', 'v1'], 4, 0.15, True),
    'trumpet': ('Trumpet', 'vsco', 'Brass/Trumpet/sus/*.wav', ['v3', 'v1'], 4, 0.15, True),
    'horn': ('French horn', 'vsco', 'Brass/F Horn/sus/*.wav', ['v2', 'v3', 'v1'], 4, 0.2, True),
    'trombone': ('Trombone', 'vsco', 'Brass/Tenor Trombone/sus/*.wav', ['v2', 'v3', 'v1'], 4, 0.2, True),
    'tuba': ('Tuba', 'vsco', 'Brass/Tuba/sus/*.wav', ['v2', 'v3', 'v1'], 4, 0.2, True),
    'glockenspiel': ('Glockenspiel', 'vsco', 'Percussion/Glock/*.wav', [''], 3, 0.4, True),
    'xylophone': ('Xylophone', 'vsco', 'Percussion/Xylo/*.wav', [''], 1.5, 0.2, True),
    'marimba': ('Marimba', 'vsco', 'Percussion/Marimba/*.wav', [''], 2.5, 0.3, True),
    'guitar': ('Nylon guitar', 'guitar', '*.flac', [''], 3, 0.3, True),
    'banjo': ('Banjo', 'banjo', 'string*/hard_*.wav', [''], 2, 0.2, True),
    'electric-bass': ('Electric bass', 'ebass', '*.wav', [''], 2, 0.2, True),
    'electric-guitar': ('Electric guitar', 'freepats', 'EGuitarFSBS-clean*/samples/bridge/small/*.flac', [''], 3, 0.25, True),
    'electric-piano': ('Electric piano', 'freepats', 'FM-Piano1*/samples/*v80.flac', [''], 3.5, 0.3, True),
    'synth-pad': ('Synth pad', 'freepats', 'SweepPad*/samples/*.flac', [''], 5, 0.8, True),
    'synth-lead': ('Synth lead', 'freepats', 'SynthSquare*/samples/*.flac', [''], 3, 0.15, True),
    'synth-bass': ('Synth bass', 'freepats', 'LatelyBass*/samples/*.flac', [''], 2.5, 0.15, True),
    'organ': ('Organ', 'freepats', 'DrawbarOrganEmulation*/samples/*.wav', [''], 3, 0.1, True),
    'ukulele': ('Ukulele', 'freepats', 'Ukulele*/samples/*.flac', [''], 2.5, 0.2, True),
    'kalimba': ('Kalimba', 'freepats', 'Kalimba*/samples/*_01.wav', [''], 3, 0.3, True),
    # For the instrument museum (/museum/): solo strings, plucked strings, saxophone.
    'violin': ('Violin', 'vsco', 'Strings/Solo Violin/Arco Vib/*.wav', ['f', 'p'], 4, 0.3, True),
    'violin-pizz': ('Violin pizzicato', 'vsco', 'Strings/Solo Violin/Pizz/*RR1.wav', ['f', 'p'], 1.5, 0.15, True),
    'viola-pizz': ('Viola pizzicato', 'vsco', 'Strings/Viola Section/pizz/*rr1.wav', ['v2', 'v1'], 1.5, 0.15, True),
    'bass-pizz': ('Double bass pizzicato', 'vsco', 'Strings/Solo Contrabass/Pizz/*rr1.wav', ['v3', 'v1'], 2, 0.15, True),
    'tenor-sax': ('Tenor saxophone', 'sax', 'samples/*.flac', ['v2', 'v3'], 4, 0.15, True),
    # A solo cello (the cellos above are a section). Played without vibrato: the museum adds it.
    'cello': ('Cello', 'cello', 'Samples/sus/*_mf_d.wav', [''], 4, 0.3, True),
    'cello-pizz-solo': ('Cello pizzicato (solo)', 'cello', 'Samples/pizzcato/*_1.wav', [''], 2, 0.15, True),
    # The harpsichord's usual stop, and its lute stop (leather pads that touch the strings).
    'harpsichord': ('Harpsichord', 'vcsl', 'Chordophones/Zithers/Harpsichord, English/Sustains/Normal/*.wav', [''], 4, 0.12, True),
    'harpsichord-lute': ('Harpsichord (lute stop)', 'vcsl', 'Chordophones/Zithers/Harpsichord, English/Sustains/Lute/*.wav', [''], 2.5, 0.12, True),
    'harmonica': ('Harmonica', 'vcsl', 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/*/*.wav', ['Normal', 'Soft'], 4, 0.12, True),
    'hammered-dulcimer': ('Hammered dulcimer', 'fluid', '*.wav', [''], 4, 0.6, True),
    'mountain-dulcimer': ('Mountain dulcimer', 'dulcimer', '*.mp3', [''], 3.5, 0.3, True),
}

# Timpani: the five VSCO drums, each tuned where the player found it. Their pitch is the
# principal (1,1) mode, which the YIN detector misses, so it is measured once by hand
# (the strongest low peak, with its partials near 1.5 and 2 times it) and kept here as MIDI.
TIMPANI = {
    'timpani': ('Timpani', 'Percussion/Timpani/Timpani{n}_Hit_v3_rr1_Sum.wav', 4.5),
    'timpani-roll': ('Timpani roll', 'Percussion/Timpani/Rolls/Timpani{n}_Roll_v3_rr1_Sum.wav', 4.5),
}
TIMPANI_PITCH = {1: 41.45, 2: 46.79, 3: 49.48, 4: 52.41, 5: 54.61}

# The organ's 16' drawbar sounds an octave under the note played: the detector hears that
# one, so the names' octave is kept.
TRUST_OCTAVE = {'organ'}

# Sources that don't name their files by note: file name to MIDI note.
NOTE_FROM = {
    # Kay banjo: hard_40.wav is MIDI 64 (the number is the note counted from C1).
    'banjo': lambda base: int(re.search(r'hard_(\d+)', base).group(1)) + 24,
    # Notes taken out of the bass soundfont by sf2_notes(), named by their MIDI note.
    'ebass': lambda base: int(base.split('.')[0]),
    # Kalimba: tines named by scale step (the FreePats SFZ gives their notes).
    # Karoryfer cello: A2_mf_d.wav, Eb1_1.wav (flats as b).
    'cello': lambda base: (lambda m: m and 12 * (int(m.group(3)) + 1) + NAMES[m.group(1)] + {'b': -1, '#': 1, '': 0}[m.group(2)])(
        re.match(r'([A-G])(b|#|)(\d)_', base)),
    # Notes taken out of the Fluid soundfont by fluid_dulcimer(), named by their MIDI note.
    'fluid': lambda base: int(base.split('.')[0]),
    # Mountain dulcimer: Gb4.mp3, flats as b; only the notes its frets play, D3 to D6
    # (not Gb3, which is out of tune).
    'dulcimer': lambda base: (lambda m: m if 50 <= m <= 86 and m != 54 and m % 12 in (0, 1, 2, 4, 6, 7, 9, 11) else None)(
        12 * (int(base[-5]) + 1) + NAMES[base[0]] - (base[1] == 'b')),
    'kalimba': lambda base: {'F3': 53, '1': 60, '2': 63, '3': 64, '4': 67, '5': 68, '6': 72, '7': 73}.get(base.split('_')[0]),
}

# name: label, file in VSCO_DIR, seconds kept
HITS = {
    'claves': ('Claves', 'Percussion/Claves1_Hit_v2_rr1_Sum.wav', 0.6),
    'log-drum-high': ('Log drum (high)', 'Percussion/LogDrumHi_MedM_v2_rr1_Sum.wav', 0.8),
    'log-drum-low': ('Log drum (low)', 'Percussion/LogDrumLo_MedM_v2_rr1_Sum.wav', 0.8),
    'cowbell': ('Cowbell', 'Percussion/Cowbell1_Hit_v2_rr1_Sum.wav', 0.8),
    'agogo': ('Agogo bell', 'VSCO 1 Percussion/varMetal/various/agogoBell_f_1.wav', 1),
    'triangle': ('Triangle', 'Percussion/Triangle3-Hit_v2_rr1_Sum.wav', 3),
    'finger-cymbals': ('Finger cymbals', 'VSCO 1 Percussion/varMetal/various/Fing_Cymb.wav', 2.5),
    'tambourine': ('Tambourine', 'Percussion/Tamb1-Hit_v2_rr1_Sum.wav', 1),
    'sleigh-bells': ('Sleigh bells', 'Percussion/Sleighbells_Hit_v1_rr1_Mid.wav', 1.2),
    'shaker': ('Shaker', "VSCO 1 Percussion/varWood/Camo's Shaker/shake1.wav", 0.5),
    'cabasa': ('Cabasa', 'VSCO 1 Percussion/varMetal/various/cabasa_1.wav', 0.6),
    'guiro': ('Guiro', 'Percussion/Guiro-Hit_v1_rr1_Sum.wav', 0.6),
    'snare': ('Snare drum', 'Percussion/Snare2-HitSN_v5_rr1_Sum.wav', 1),
    'bass-drum': ('Bass drum', 'Percussion/BDrumNewhit_v4_rr1_Sum.wav', 2),
    'conga': ('Conga', 'Percussion/Conga-HitN_v2_rr1_Sum.wav', 1),
    'bongo-high': ('Bongo (high)', 'VSCO 1 Percussion/drums/other/Bongos/HighBongo1.wav', 0.6),
    'bongo-low': ('Bongo (low)', 'VSCO 1 Percussion/drums/other/Bongos/LowBongo1.wav', 0.7),
    'cymbal': ('Crash cymbal', 'Percussion/cymbal-crash1_mf_rr1.wav', 3.5),
    # For the instrument museum. The rolls loop in the player, so a few seconds is enough.
    'gong': ('Gong', 'Percussion/gongHit_f.wav', 9),
    'sus-cymbal': ('Suspended cymbal', 'Percussion/susCymb1-hit_f_rr1.wav', 5),
    'sus-cymbal-roll': ('Suspended cymbal roll', 'Percussion/susCymb1-cresc-Median_v1.wav', 8),
    'snare-roll': ('Snare drum roll', 'Percussion/Snare2-rollSN_v3_rr1_Sum.wav', 4),
    'triangle-roll': ('Triangle roll', 'Percussion/Triangle3-Roll_v2_rr1_Sum.wav', 4),
    'tambourine-roll': ('Tambourine roll', 'Percussion/Tamb1-Roll_v2_rr1_Sum.wav', 4),
    'tambourine-shake': ('Tambourine shake', 'Percussion/Tamb1-Shake_v1_rr1_Sum.wav', 1.5),
}

# The drum kit: one overhead-mic hit each, from the Salamander Drumkit.
KIT = {
    'kit-kick': ('Kick', 'OH/kick_OH_F_1.wav', 1.2),
    'kit-snare': ('Snare', 'OH/snare_OH_F_1.wav', 1),
    'kit-snare-ghost': ('Snare ghost note', 'OH/snare_OH_Ghost_1.wav', 0.6),
    'kit-cross-stick': ('Cross-stick', 'OH/snareStick_OH_F_1.wav', 0.6),
    'kit-hihat-closed': ('Hi-hat closed', 'OH/hihatClosed_OH_F_1.wav', 0.5),
    'kit-hihat-open': ('Hi-hat open', 'OH/hihatOpen_OH_F_1.wav', 1.6),
    'kit-hihat-pedal': ('Hi-hat pedal', 'OH/hihatFoot_OH_MP_1.wav', 0.5),
    'kit-tom-high': ('High tom', 'OH/hiTom_OH_F_1.wav', 1.2),
    'kit-tom-low': ('Low tom', 'OH/loTom_OH_MP_1.wav', 1.5),
    'kit-ride': ('Ride', 'OH/ride1_OH_MP_1.wav', 2.5),
    'kit-ride-bell': ('Ride bell', 'OH/ride1Bell_OH_F_1.wav', 2.5),
    'kit-crash': ('Crash', 'OH/crash1_OH_FF_1.wav', 3.5),
    'kit-splash': ('Splash', 'OH/splash1_OH_F_1.wav', 2),
}

# Body percussion: name -> label, seconds kept, and what it's made of: [(source, how fast it's played,
# what's above it that's left out in Hz, how loud, how quickly it dies away in seconds)]. A source is a
# recording in Fluid R3, the snap, or a hit that's been built already. A thigh is a duller clap with a
# hollow under it, and a foot is a drum, a wooden floor and the slap of a shoe.
BODY = {
    'snap': ('Finger snap', 0.3, [('snap', 1, None, 1, None)]),
    'clap': ('Hand clap', 0.35, [('Clap(L)', 1, None, 1, None)]),
    'pat': ('Thigh pat', 0.3, [('Clap(L)', 0.62, 1000, 1, 0.06), ('bongo-low', 0.8, 450, 0.55, 0.05)]),
    'stamp': ('Foot stamp', 0.45, [('bass-drum', 1.25, None, 1, 0.09), ('log-drum-low', 0.8, 900, 0.7, 0.06), ('Clap(L)', 0.5, 1500, 0.28, None)]),
}

# The museum's extra dynamic levels (--layers). Softest first; vel is the top of the touch
# strength, 0 to 1, that each level plays up to. 'main' is the instrument's usual samples above,
# which every other page plays. A level only changes the sound's colour and some of its loudness:
# the build keeps half the recorded difference in loudness (in dB), and the player sets the rest.
LAYERED = {
    # Salamander's velocity layers (1 to 16): pianissimo, mezzo piano, the usual 10, fortissimo.
    'piano': [(0.3, 3), (0.6, 7), (0.82, 'main'), (1, 14)],
}

# Hits with several dynamic levels and alternate takes (round robins), so fast repeats don't
# sound like the same recording again and again: name -> [(vel, [file, ...]), ...]. Files are in
# VSCO_DIR, or DRUMS_DIR for kit-*; the main file (HITS, KIT) is listed where it belongs.
def _takes(pattern, n):
    return [pattern.format(i) for i in range(1, n + 1)]


HIT_LAYERS = {
    'kit-kick': [(0.45, _takes('OH/kick_OH_P_{}.wav', 4)), (0.82, _takes('OH/kick_OH_F_{}.wav', 4)), (1, _takes('OH/kick_OH_FF_{}.wav', 4))],
    'kit-snare': [(0.55, _takes('OH/snare_OH_MP_{}.wav', 4)), (0.85, _takes('OH/snare_OH_F_{}.wav', 4)), (1, _takes('OH/snare_OH_FF_{}.wav', 4))],
    'kit-snare-ghost': [(1, _takes('OH/snare_OH_Ghost_{}.wav', 4))],
    'kit-cross-stick': [(1, _takes('OH/snareStick_OH_F_{}.wav', 4))],
    'kit-hihat-closed': [(0.6, _takes('OH/hihatClosed_OH_P_{}.wav', 4)), (1, _takes('OH/hihatClosed_OH_F_{}.wav', 4))],
    'kit-hihat-open': [(0.45, _takes('OH/hihatOpen_OH_P_{}.wav', 3)), (0.8, _takes('OH/hihatOpen_OH_F_{}.wav', 3)), (1, _takes('OH/hihatOpen_OH_FF_{}.wav', 3))],
    'kit-hihat-pedal': [(1, _takes('OH/hihatFoot_OH_MP_{}.wav', 4))],
    'kit-tom-high': [(0.45, _takes('OH/hiTom_OH_P_{}.wav', 4)), (0.82, _takes('OH/hiTom_OH_F_{}.wav', 4)), (1, _takes('OH/hiTom_OH_FF_{}.wav', 4))],
    'kit-tom-low': [(0.4, _takes('OH/loTom_OH_PP_{}.wav', 3)), (0.8, _takes('OH/loTom_OH_MP_{}.wav', 4)), (1, _takes('OH/loTom_OH_FF_{}.wav', 4))],
    'kit-ride': [(0.82, _takes('OH/ride1_OH_MP_{}.wav', 4)), (1, _takes('OH/ride1_OH_FF_{}.wav', 3))],
    'kit-ride-bell': [(1, _takes('OH/ride1Bell_OH_F_{}.wav', 3))],
    'kit-crash': [(0.6, _takes('OH/crash1_OH_P_{}.wav', 3)), (1, _takes('OH/crash1_OH_FF_{}.wav', 3))],
    'kit-splash': [(0.6, _takes('OH/splash1_OH_P_{}.wav', 3)), (1, _takes('OH/splash1_OH_F_{}.wav', 3))],
    'snare': [(v, [f'Percussion/Snare2-HitSN_v{n}_rr{r}_Sum.wav' for r in (1, 2)]) for v, n in ((0.25, 1), (0.45, 3), (0.7, 5), (0.88, 7), (1, 9))],
    'bass-drum': [(v, [f'Percussion/BDrumNewhit_v{n}_rr{r}_Sum.wav' for r in (1, 2)]) for v, n in ((0.4, 2), (0.8, 4), (1, 7))],
    'cymbal': [(v, [f'Percussion/cymbal-crash1_{n}_rr{r}.wav' for r in (1, 2)]) for v, n in ((0.3, 'pp'), (0.55, 'mp'), (0.82, 'mf'), (1, 'ff'))],
    'sus-cymbal': [(v, [f'Percussion/susCymb1-hit_{n}_rr{r}.wav' for r in (1, 2)]) for v, n in ((0.3, 'pp'), (0.6, 'mp'), (0.85, 'f'), (1, 'fff'))],
    'tambourine': [(v, [f'Percussion/Tamb1-Hit_v{n}_rr{r}_Sum.wav' for r in (1, 2)]) for v, n in ((0.6, 1), (1, 2))],
    'triangle': [(v, [f'Percussion/Triangle3-Hit_v{n}_rr{r}_Sum.wav' for r in (1, 2)]) for v, n in ((0.6, 1), (1, 2))],
    'gong': [(v, [f'Percussion/gongHit_{n}.wav']) for v, n in ((0.35, 'p'), (0.65, 'mf'), (0.88, 'f'), (1, 'fff'))],
}

CREDITS = {
    'harpsichord': 'vcsl',
    'harpsichord-lute': 'vcsl',
    'harmonica': 'vcsl',
    'hammered-dulcimer': 'fluid',
    'mountain-dulcimer': 'rocchio-dulcimer',
    'piano': 'salamander',
    'tenor-sax': 'freepats-sax',
    'cello': 'karoryfer-cello',
    'cello-pizz-solo': 'karoryfer-cello',
    'guitar': 'freepats-guitar',
    'banjo': 'flamestudios-banjo',
    'electric-bass': 'flamestudios-bass',
    **{n: 'freepats' for n in ('electric-guitar', 'electric-piano', 'synth-pad', 'synth-lead', 'synth-bass', 'organ', 'ukulele', 'kalimba')},
}


def sf2_notes(path, out):
    """Writes the loudest velocity layer of each note in a SoundFont to out/<midi>.wav.
    Sample headers name the layer (Lv1 to Lv4) and give the note; the build's pitch
    detector then corrects the octave and tuning like any other source."""
    import struct
    import wave
    b = open(path, 'rb').read()

    def chunks(off, end):
        while off < end:
            cid, size = struct.unpack('<4sI', b[off:off + 8])
            yield cid, off + 8, size
            off += 8 + size + (size & 1)
    smpl = shdr = None
    for cid, o, size in chunks(12, len(b)):
        if cid == b'LIST':
            for c2, o2, s2 in chunks(o + 4, o + size):
                if c2 == b'smpl':
                    smpl = o2
                elif c2 == b'shdr':
                    shdr = (o2, s2)
    best = {}
    o, size = shdr
    for i in range(size // 46):
        r = b[o + i * 46:o + (i + 1) * 46]
        name = r[:20].split(b'\0')[0].decode('latin1')
        start, end, _, _, rate, note, _, _, _ = struct.unpack('<IIIIIBbHH', r[20:])
        layer = re.match(r'Lv(\d)', name)
        if not layer or end <= start or not rate:
            continue
        if note not in best or int(layer.group(1)) > best[note][0]:
            best[note] = (int(layer.group(1)), start, end, rate)
    os.makedirs(out, exist_ok=True)
    for note, (_, start, end, rate) in best.items():
        with wave.open(os.path.join(out, f'{note}.wav'), 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(b[smpl + start * 2:smpl + end * 2])
    return out


def fluid_dulcimer(path, out):
    """Writes the hammered dulcimer's notes in the Fluid R3 soundfont to out/<midi>.wav. Each is a
    second or two of the string, then a steady loop the synth fades: here the loop fades by
    itself, at the rate the recording was dying away."""
    import struct
    import wave
    b = open(path, 'rb').read()
    data = b.index(b'smpl', b.index(b'sdta')) + 8
    o = b.index(b'shdr', b.index(b'pdta'))
    size = struct.unpack('<I', b[o + 4:o + 8])[0]
    midi = {'c3': 60, 'g3': 67, 'c4': 72, 'g4': 79, 'c5': 84, 'c6': 96}
    for i in range(size // 46):
        r = b[o + 8 + i * 46:o + 54 + i * 46]
        m = re.match(r'dulci_(\w\d)\(L\)', r[:20].split(b'\0')[0].decode('latin1'))
        if not m:
            continue
        start, _, l0, l1, rate = struct.unpack('<IIIII', r[20:40])
        x = np.frombuffer(b[data + 2 * start:data + 2 * l1], '<i2').astype(np.float64)
        loop = x[l0 - start:]
        n = int(rate * 4.5)
        full = np.concatenate([x, np.tile(loop, n // len(loop) + 1)])[:max(n, len(x))]
        # 9 dB a second, as it was fading before the loop
        t = np.maximum(0, np.arange(len(full)) - (l0 - start)) / rate
        full *= 10 ** (-9 * t / 20)
        with wave.open(os.path.join(out, f'{midi[m.group(1)]}.wav'), 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(full.astype('<i2').tobytes())
    return out


def fluid_sample(path, name):
    """One recording in the Fluid R3 soundfont, by its name there."""
    import struct
    b = open(path, 'rb').read()
    data = b.index(b'smpl', b.index(b'sdta')) + 8
    o = b.index(b'shdr', b.index(b'pdta')) + 8
    while b[o:o + 20].split(b'\0')[0].decode('latin1') != name:
        o += 46
    start, end = struct.unpack('<II', b[o + 20:o + 28])
    return np.frombuffer(b[data + 2 * start:data + 2 * end], '<i2').astype(np.float64) / 32768


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def encode(x, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-codec:a', 'libmp3lame', '-q:a', '5', path],
                   input=x.astype(np.float32).tobytes(), check=True)


def trim(x, seconds):
    """Start just before the onset; keep `seconds`, fading the last part out."""
    peak = np.max(np.abs(x)) or 1
    start = max(0, int(np.argmax(np.abs(x) > peak * 0.02)) - int(0.002 * SR))
    x = x[start:]
    if seconds:
        x = x[:int(seconds * SR)]
    # Drop a silent tail.
    loud = np.nonzero(np.abs(x) > peak * 0.001)[0]
    if len(loud):
        x = x[:loud[-1] + 1]
    fade = min(len(x) // 4, int(0.4 * SR))
    if fade:
        x[-fade:] *= np.linspace(1, 0, fade) ** 2
    x[:16] *= np.linspace(0, 1, 16)
    return x


def pitch(x):
    """Fundamental in Hz (YIN), measured on the steady part of the note."""
    seg = x[int(0.15 * SR):int(0.65 * SR)] if len(x) > 0.7 * SR else x[int(0.02 * SR):int(0.3 * SR)]
    w = 2048
    if len(seg) < 2 * w:
        return None
    lo, hi = int(SR / 4500), int(SR / 25)
    frames = [seg[i:i + 2 * w] for i in range(0, len(seg) - 2 * w, w // 2)][:12]
    taus = []
    for f in frames:
        d = np.array([np.sum((f[:w] - f[t:t + w]) ** 2) for t in range(hi + 1)])
        cm = d[1:] * np.arange(1, hi + 1) / np.maximum(np.cumsum(d[1:]), 1e-12)
        cm = np.concatenate([[1], cm])
        below = np.nonzero(cm[lo:] < 0.15)[0]
        t = lo + (below[0] if len(below) else int(np.argmin(cm[lo:])))
        while t + 1 <= hi and cm[t + 1] < cm[t]:
            t += 1
        if 1 <= t < hi:  # parabolic interpolation
            a, b, c = cm[t - 1], cm[t], cm[t + 1]
            t = t + (a - c) / (2 * (a - 2 * b + c) or 1)
        taus.append(t)
    hz = SR / float(np.median(taus))
    # YIN finds the right note; the strongest spectral peak near it gives the cents.
    win = x[int(0.05 * SR):int(1.05 * SR)]
    win = win * np.hanning(len(win))
    spec = np.abs(np.fft.rfft(win, 8 * len(win)))
    freqs = np.fft.rfftfreq(8 * len(win), 1 / SR)
    near = (freqs > hz * 2 ** (-0.6 / 12)) & (freqs < hz * 2 ** (0.6 / 12))
    return float(freqs[near][np.argmax(spec[near])]) if near.any() else hz


def label_midi(name):
    m = re.search(r'(?<![A-Za-z])([A-G])(#?)(-?\d)(?=[_v.]|$)', name)
    if not m:
        return None
    return 12 * (int(m.group(3)) + 1) + NAMES[m.group(1)] + (1 if m.group(2) else 0)


def build_pitched(name, spec, src):
    label, source, pattern, layers, seconds, release, even = spec
    files = sorted(glob.glob(os.path.join(src[source], pattern)))
    by_note = {}
    for f in files:
        base = os.path.basename(f)
        how = NOTE_FROM.get(name) or NOTE_FROM.get(source)
        m = how(base) if how else label_midi(base)
        if m is None:
            continue
        rank = next((i for i, l in enumerate(layers) if not l or re.search(rf'_{l}(_|\.|$)', base)), None)
        if rank is not None and (m not in by_note or rank < by_note[m][0]):
            by_note[m] = (rank, f)
    zones = []
    for m, (_, f) in sorted(by_note.items()):
        x = decode(f)
        hz = pitch(x)
        measured = 69 + 12 * np.log2(hz / 440) if hz else None
        zones.append({'labelled': m, 'measured': measured, 'file': f, 'x': x})
    # The octave shift that fits most notes: some sources call middle C "C3".
    shifts = [round((z['measured'] - z['labelled']) / 12) for z in zones if z['measured'] is not None]
    shift = max(set(shifts), key=shifts.count) * 12 if shifts else 0
    if name in TRUST_OCTAVE:
        shift = 0
    out = []
    for z in zones:
        root = z['labelled'] + shift
        tune = 0
        if z['measured'] is not None:
            cents = (z['measured'] - root) * 100
            if abs(cents) >= 50 and abs(cents) < 150:
                # Mislabelled in the source (VSCO's clarinet "F#5" is an F).
                print(f'  {name}: {os.path.basename(z["file"])} measured {z["measured"]:.2f}, relabelled')
                root = int(round(z['measured']))
                cents = (z['measured'] - root) * 100
            if abs(cents) < 50:
                # Pianos are stretch tuned on purpose.
                tune = round(cents) if name != 'piano' else 0
            else:
                print(f'  {name}: {os.path.basename(z["file"])} measured {z["measured"]:.2f}, using {root}')
        x = trim(z['x'], seconds if seconds else max(2, min(7, 7 - (root - 21) * 0.06)))
        z.update(root=root, tune=tune, x=x)
        out.append(z)
    # A relabelled note that lands on another sample's note is dropped; its neighbours cover it.
    taken = {z['labelled'] + shift for z in out}
    out = [z for z in out if z['root'] == z['labelled'] + shift or z['root'] not in taken]
    rms = lambda x: np.sqrt(np.mean(x[:int(0.5 * SR)] ** 2)) or 1
    if even:
        target = np.median([rms(z['x']) for z in out])
        for z in out:
            z['x'] *= target / rms(z['x'])
    top = max(np.max(np.abs(z['x'])) for z in out)
    entries = []
    for z in out:
        rel = f'{name}/{z["root"]}.mp3'
        encode(z['x'] * 0.89 / top, os.path.join(OUT, rel))
        entry = {'midi': z['root'], 'file': rel}
        if z['tune']:
            entry['tune'] = z['tune']
        entries.append(entry)
    print(f'{name}: {len(entries)} notes {entries[0]["midi"]}-{entries[-1]["midi"]}, octave shift {shift // 12}')
    inst = {'label': label, 'kind': 'pitched', 'release': release, 'zones': entries,
            'credit': CREDITS.get(name, 'vsco')}
    return inst


def build_timpani(name, spec, src):
    label, pattern, seconds = spec
    entries = []
    xs = {n: trim(decode(os.path.join(src['vsco'], pattern.format(n=n))), seconds) for n in TIMPANI_PITCH}
    top = max(np.max(np.abs(x)) for x in xs.values())
    for n, x in xs.items():
        midi = int(round(TIMPANI_PITCH[n]))
        rel = f'{name}/{midi}.mp3'
        encode(x * 0.89 / top, os.path.join(OUT, rel))
        entries.append({'midi': midi, 'file': rel, 'tune': round((TIMPANI_PITCH[n] - midi) * 100)})
    print(f'{name}: {len(entries)} drums')
    return {'label': label, 'kind': 'pitched', 'release': 0.4, 'zones': entries, 'credit': 'vsco'}


def source_file(root, path):
    """A file in a source folder. The drum kit's OH/x.wav is also found as x.wav or x.flac in a
    flat folder (some copies of the Salamander Drumkit come that way)."""
    full = os.path.join(root, path)
    if os.path.exists(full):
        return full
    stem = os.path.splitext(os.path.basename(path))[0]
    for ext in ('.wav', '.flac'):
        for cand in (os.path.join(root, stem + ext), os.path.join(root, os.path.dirname(path), stem + ext)):
            if os.path.exists(cand):
                return cand
    raise FileNotFoundError(full)


def build_hit(name, spec, src, source='vsco'):
    label, path, seconds = spec
    x = trim(decode(source_file(src[source], path)), seconds)
    rel = f'hits/{name}.mp3'
    encode(x * 0.89 / np.max(np.abs(x)), os.path.join(OUT, rel))
    entry = {'label': label, 'kind': 'hit', 'file': rel, 'credit': {'vsco': 'vsco', 'drums': 'salamander-drums'}[source]}
    if source == 'drums':
        entry['group'] = 'kit'
    return entry


def build_body(name, spec, src):
    label, seconds, parts = spec
    out = np.zeros(int(seconds * SR))
    for what, rate, top, vol, falls in parts:
        x = src['snap'] if what == 'snap' else src['claps'] if what.startswith('Clap') else decode(os.path.join(OUT, f'hits/{what}.mp3'))
        x = trim(x, None)
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
        if top:
            f = np.fft.rfftfreq(2 * len(x), 1 / SR)
            x = np.fft.irfft(np.fft.rfft(x, 2 * len(x)) / np.sqrt(1 + (f / top) ** 4))[:len(x)]
        if falls:
            x = x * np.exp(-np.arange(len(x)) / SR / falls)
        x = x[:len(out)]
        out[:len(x)] += vol * x / np.max(np.abs(x))
    out = trim(out, seconds)
    rel = f'hits/{name}.mp3'
    encode(out * 0.89 / np.max(np.abs(out)), os.path.join(OUT, rel))
    return {'label': label, 'kind': 'hit', 'file': rel, 'credit': 'snap' if name == 'snap' else 'fluid'}


def loudness(x):
    """RMS of the first part of a sound, where its loudness is heard."""
    return float(np.sqrt(np.mean(x[:int(0.3 * SR)] ** 2))) or 1e-9


def scaled(x, gain):
    """x times gain, turned down if that would clip."""
    peak = np.max(np.abs(x)) * gain
    return x * (gain if peak < 0.99 else 0.99 / np.max(np.abs(x)))


def build_hit_layers(name, inst, src):
    """The extra levels and takes of a hit, matched in loudness to its main file."""
    source = 'drums' if name.startswith('kit-') else 'vsco'
    spec = (KIT if source == 'drums' else HITS)[name]
    _, main_path, seconds = spec
    main = trim(decode(source_file(src[source], main_path)), seconds)
    main_gain = 0.89 / np.max(np.abs(main))
    main_stem = os.path.splitext(os.path.basename(main_path))[0]
    layers = []
    count = 0
    for vel, paths in HIT_LAYERS[name]:
        files = []
        for path in paths:
            stem = os.path.splitext(os.path.basename(path))[0]
            if stem == main_stem:
                files.append(inst['file'])
                continue
            x = trim(decode(source_file(src[source], path)), seconds)
            # Keep half the recorded difference in loudness from the main file.
            gain = main_gain * (loudness(main) / loudness(x)) ** 0.5
            rel = f'hits/{name}/{stem.lower()}.mp3'
            encode(scaled(x, gain), os.path.join(OUT, rel))
            files.append(rel)
            count += 1
        layers.append({'vel': vel, 'files': files})
    print(f'{name}: {len(layers)} levels, {count} extra takes')
    return layers


def build_pitched_layers(name, inst, src, extra):
    """Extra velocity layers of a pitched instrument (the piano): the same notes as its main
    zones, each matched in loudness to the main sample of that note."""
    label, source, pattern, _, seconds, _, _ = PITCHED[name]
    by_note = lambda folder: {label_midi(os.path.basename(f)): f for f in glob.glob(os.path.join(folder, pattern))}
    main_files = by_note(src[source])
    roots = {z['midi'] for z in inst['zones']}
    # The main build's octave shift: the one that names the most main zones.
    labels = [m for m in main_files if m is not None]
    shift = max((-24, -12, 0, 12, 24), key=lambda k: sum(m + k in roots for m in labels))
    length = lambda root: seconds if seconds else max(2, min(7, 7 - (root - 21) * 0.06))
    mains = {m + shift: trim(decode(f), length(m + shift)) for m, f in main_files.items() if m is not None and m + shift in roots}
    top = max(np.max(np.abs(x)) for x in mains.values())
    layers = []
    for vel, which in LAYERED[name]:
        if which == 'main':
            layers.append({'vel': vel, 'main': True})
            continue
        files = by_note(extra[str(which)])
        zones = []
        for m, f in sorted((m, f) for m, f in files.items() if m is not None):
            root = m + shift
            if root not in mains:
                continue
            x = trim(decode(f), length(root))
            gain = (0.89 / top) * (loudness(mains[root]) / loudness(x)) ** 0.5
            rel = f'{name}/v{which}/{root}.mp3'
            encode(scaled(x, gain), os.path.join(OUT, rel))
            zones.append({'midi': root, 'file': rel})
        print(f'{name}: layer v{which}, {len(zones)} notes')
        layers.append({'vel': vel, 'zones': zones})
    return layers


def main():
    argv = sys.argv[1:]
    opts = {}
    layers_only = '--layers-only' in argv
    if layers_only:
        argv.remove('--layers-only')
    with_layers = layers_only or '--layers' in argv
    if '--layers' in argv:
        argv.remove('--layers')
    for flag in ('--only', '--guitar', '--banjo', '--ebass', '--freepats', '--sax', '--cello', '--vcsl', '--fluid', '--snap', '--dulcimer', '--piano-layers'):
        if flag in argv:
            i = argv.index(flag)
            opts[flag] = argv[i + 1]
            del argv[i:i + 2]
    args = argv
    only = set(opts['--only'].split(',')) if '--only' in opts else None
    src = {'vsco': args[0], 'piano': args[1], 'drums': args[2] if len(args) > 2 else None,
           'guitar': opts.get('--guitar'), 'banjo': opts.get('--banjo'), 'ebass': None,
           'freepats': opts.get('--freepats'), 'sax': opts.get('--sax'), 'cello': opts.get('--cello'),
           'vcsl': opts.get('--vcsl'), 'fluid': None, 'dulcimer': opts.get('--dulcimer')}
    piano_layers = dict(kv.split('=', 1) for kv in opts['--piano-layers'].split(',')) if opts.get('--piano-layers') else {}
    if opts.get('--ebass'):
        import tempfile
        src['ebass'] = sf2_notes(opts['--ebass'], tempfile.mkdtemp())
    if opts.get('--fluid'):
        import tempfile
        src['fluid'] = fluid_dulcimer(opts['--fluid'], tempfile.mkdtemp())
        src['claps'] = fluid_sample(opts['--fluid'], 'Clap(L)')
    if opts.get('--snap'):
        # Not the fingers rubbing before it.
        x = decode(opts['--snap'])
        src['snap'] = x[np.argmax(np.abs(x)) - int(0.002 * SR):]
    index_path = os.path.join(OUT, 'index.json')
    index = json.load(open(index_path)) if os.path.exists(index_path) else {}
    instruments = index.get('instruments', {})
    for name, spec in ({} if layers_only else PITCHED).items():
        if spec[1] in ('guitar', 'banjo', 'ebass', 'freepats', 'sax', 'cello', 'vcsl', 'fluid', 'dulcimer') and not src[spec[1]]:
            continue
        if not only or name in only:
            instruments[name] = build_pitched(name, spec, src)
    for name, spec in ({} if layers_only else TIMPANI).items():
        if not only or name in only:
            instruments[name] = build_timpani(name, spec, src)
    for name, spec in ({} if layers_only else HITS).items():
        if not only or name in only:
            instruments[name] = build_hit(name, spec, src)
    for name, spec in ({} if layers_only else BODY).items():
        if ('snap' if name == 'snap' else 'claps') in src and (not only or name in only):
            instruments[name] = build_body(name, spec, src)
    if src['drums'] and not layers_only:
        for name, spec in KIT.items():
            if not only or name in only:
                instruments[name] = build_hit(name, spec, src, 'drums')
    if with_layers:
        for name in LAYERED:
            if (not only or name in only) and name in instruments and all(str(w) in piano_layers for _, w in LAYERED[name] if w != 'main'):
                instruments[name]['layers'] = build_pitched_layers(name, instruments[name], src, piano_layers)
        for name in HIT_LAYERS:
            if (not only or name in only) and name in instruments and (src['drums'] or not name.startswith('kit-')):
                instruments[name]['layers'] = build_hit_layers(name, instruments[name], src)
    index['instruments'] = instruments
    index.setdefault('voices', {})
    index['credits'] = {
        'salamander': 'Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0',
        'vsco': 'VSCO 2: Community Edition by Versilian Studios (Sam Gossner) and Ivy Audio (Simon Dalzell), CC0',
        'salamander-drums': 'Salamander Drumkit by Alexander Holm, CC BY-SA 3.0',
        'freepats-guitar': 'Spanish Classical Guitar by Roberto (FreePats project), CC0',
        'freepats': 'FreePats project (freepats.zenvoid.org) sound banks, CC0',
        'freepats-sax': 'Tenor Saxophone by Roberto (FreePats project), from VSCO 2 samples, CC0',
        'flamestudios-bass': 'Ibanez Electric Bass Guitar by FlameStudios (Gary Campion), GNU GPL v3',
        'flamestudios-banjo': 'Kay 5-String Banjo by FlameStudios (Gary Campion), SFZ edit by S. Christian Collins, GNU GPL v3',
        'karoryfer-cello': 'Karoryfer x bigcat cello by Karoryfer Samples and bigcat instruments, played by Kamila Borowiak, CC0',
        'vcsl': 'Versilian Community Sample Library by Versilian Studios (Sam Gossner), CC0',
        'fluid': 'Fluid R3 GM soundfont by Frank Wen, MIT licence',
        'snap': 'Finger snap by SoundCollectah (freesound.org/s/109400), CC0',
        'rocchio-dulcimer': 'Mountain Dulcimer by Jeff Rocchio, public domain (CC BY 3.0 where it is mirrored)',
    }
    with open(index_path, 'w') as f:
        json.dump(index, f, indent=1)
        f.write('\n')


if __name__ == '__main__':
    main()
