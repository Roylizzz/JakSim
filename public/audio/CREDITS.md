# JakSim Regional Sound Asset Library: Provenance, Credits & Licenses

All audio assets in `public/audio/` are processed excerpts of open-licensed real-world field recordings. Provenance is documented honestly: genuine Indonesian field recordings are labeled **Indonesia Verified**, East/Southeast Asian urban equivalents are labeled **Asian Regional Proxy**, and physical transport/weather equivalents recorded outside Indonesia are explicitly labeled **Global Physical Proxy** (never misrepresented as Jakarta recordings).

## Jakarta KRL Physical Synthesis (Project-Owned numpy/scipy DSP)

- `train_krl_roll_synth_a.mp3` & `train_krl_roll_synth_b.mp3` — **Jakarta KRL Physics Synth** — Seamless mono rolling beds (`18.0 s` & `17.8 s`, decorrelated L/R channels so Web Audio live 3D HRTF never double-processes binaural cues) extracted from the pure 8-car KRL body passby (`t = 21.15..26.85 s`) of `KRL_lewat_trackside_speaker.wav` (bogie rolling noise, traction motor hum, pantograph hiss, and ground-reflection acoustics; zero crickets/crossing bell bleed).
- `rail_joint_krl_0..2.mp3` — **Jakarta KRL Physics Synth** — Individual synthesized steel rail-joint axle clack transients (`0.52 s` each, peak aligned at `t = 0.068 s` for `playAxleHit()`).

## Nuclear Surface-Burst Score (Project-Owned Physical-Model Synthesis)

- `nuclear/{localized,regional}_a.mp3` + `_b.mp3`: **Physical-Model Synth, not a recording**. First-order ambisonic sprites (ACN/SN3D; `a` = W X, `b` = Y Z, plain stereo so no mid/side coding), one per class, in a ground-zero frame (+X toward ground zero). Stems: `ground` (ground wave from below, window rattle), `shock_near` (facade slaps, the district's glass going, first collapses), `blast` (outflow wind from ground zero, Doppler debris fly-bys), `negative` (lull, then inflow from behind, structural creaks), `rumble` (rolling thunder from the cloud and the city), `afterwind` (seamless inflow loop). Decoded at runtime to eight virtual HRTF speakers that turn with the camera.
- `nuclear/{localized,regional}_mono.mp3`: `crack_near` (Friedlander pulse with turbulent shocklets, soft-saturated), `crack_far` (absorption-rounded N-wave, no sharp crack), `fireball` (seamless combustion roar loop). Placed as moving HRTF point sources.
- `nuclear/ears.mp3`: head-locked threshold-shift ringing near 4 kHz, 3.99 kHz left / 4.17 kHz right.
- Generator: `scripts/audio/synth-nuclear.mjs` (deterministic, seeded; `node scripts/audio/synth-nuclear.mjs` re-renders bit-identical sources, ffmpeg libmp3lame encodes). Timing scales with the sim's own positive phase (`impactEnergy().duration`), so Class II runs 1.33x longer. Yields are the diorama's fictional scales, not a real weapon.
- What the score follows, as character, not as calibrated levels: silent flash, ground shock and sound later, rolling thunder rather than a sharp crack far out (Greisen, Serber and other Trinity accounts, https://www.atomicarchive.com/resources/documents/trinity/serber.html, https://www.dannen.com/decision/greisen.html); a "disagreeable click in my ears and finally the rolling thunder" closer in (Nevada observer, quoted at https://ahf.nuclearmuseum.org/ahf/key-documents/trinity-test-eyewitnesses/); no sound heard at the centre (Hersey, *Hiroshima*, secondhand via https://scalar.usc.edu/works/seeing-crossroads/media/herseys-hiroshima, not verified against the book); cube-root blast scaling and the dynamic-pressure phase outlasting the overpressure phase (Glasstone & Dolan 1977; DNA-EM-1). The threshold-shift ringing and the post-flash street hush are score choices.

## Indonesia Verified Recordings

- `station_pa_indo.mp3` — **Indonesia Verified** — Wikimedia Commons: *Train Announcement in Indonesia - Kereta Api Argo Muria.ogg* by Germartin1 (CC BY-SA 4.0) — https://commons.wikimedia.org/wiki/File:Train_Announcement_in_Indonesia_-_Kereta_Api_Argo_Muria.ogg
- `reg_market.mp3` — **Indonesia Verified** — Radio Aporee (`aporee_71968_84053`): *Audiowalk on Malioboro Street, Yogyakarta, Indonesia* by Eric Desjeux (CC BY / Radio Aporee) — https://archive.org/download/aporee_71968_84053/EricDesjeuxMalioboro250120.mp3
- `reg_night_cafe_indo.mp3` — **Indonesia Verified** — Radio Aporee (`aporee_71806_83864`): *Coucou Cafe at nightfall, Tetebatu, Lombok, Indonesia* by Eric Desjeux (CC BY 3.0) — https://archive.org/download/aporee_71806_83864/TetebatuCoucouCafeatnightfallLombokIndonesia28122025.mp3
- `reg_street_indo.mp3` — **Indonesia Verified** — Radio Aporee (`aporee_53865_61583`): *Rail line & roadside vendors, Jl. Raya Gelam, Sidoarjo, East Java, Indonesia* by Xavier Vochelle (CC BY 3.0) — https://archive.org/download/aporee_53865_61583/Gacang.mp3
- `rain_storm.mp3` — **Indonesia Verified** — Radio Aporee (`aporee_68718_79710`): *Heavy monsoon rainstorm, Seminyak, Bali, Indonesia* (CC / Radio Aporee) — https://archive.org/download/aporee_68718_79710/062425201550VillaPinoSeminyakrainstorm.mp3

## Asian Regional Proxies (Southeast / East Asian Urban Equivalents)

- `reg_city_traffic.mp3` — **Asian Regional Proxy** — Radio Aporee (`aporee_22888_26583`): Asian arterial street traffic & scooters (CC / Radio Aporee) — https://archive.org/download/aporee_22888_26583/SoundMap201405041.mp3
- `reg_night_cafe.mp3` — **Asian Regional Proxy** — Radio Aporee (`aporee_43836_49893`): Late-night Asian outdoor dining courtyard (CC / Radio Aporee) — https://archive.org/download/aporee_43836_49893/soundmap201904186.mp3
- `reg_park_birds.mp3` — **Asian Regional Proxy** — Radio Aporee (`aporee_45088_51223`): Da'an Forest Park subtropical urban birdsong (CC / Radio Aporee) — https://archive.org/download/aporee_45088_51223/soundmap201906281.mp3
- `train_station_amb.mp3` — **Asian Regional Proxy** — Radio Aporee (`aporee_19606_22770`): Zhongli Station platform ambience (CC / Radio Aporee) — https://archive.org/download/aporee_19606_22770/SoundMap2013091616.mp3

## Global Physical Proxies (Honest Origin Documented; Spectral/Physics-Shaped for Jakarta)

- `train_krl_roll_a.mp3` — **Global Physical Proxy** (Rudolstadt, Germany) — Radio Aporee (`aporee_12092_14178`): Exterior steel train passby on ballast rails (CC / Radio Aporee) — https://archive.org/download/aporee_12092_14178/RudolstadtBahnhofGterzugDurchfahrt.mp3
- `train_krl_roll_b.mp3` — **Global Physical Proxy** (Basel, Switzerland) — Radio Aporee (`aporee_1782_46960`): Exterior steel train passby on tracks (CC / Radio Aporee) — https://archive.org/download/aporee_1782_46960/Aporee180203001Pasingfreighttrain.mp3
- `train_krl_roll_c.mp3` — **Global Physical Proxy** (Moscow, Russia) — Radio Aporee (`aporee_44779_50891`): Exterior passing train metal rail sing (CC BY-NC-SA / Radio Aporee) — https://archive.org/download/aporee_44779_50891/MoscowGrazhdanskayaTrainStationTrainpassbyMETALRAILSSING2Edited.mp3
- `train_rail_indo.mp3` — **Global Physical Proxy** (Exterior steel rail bridge) — Radio Aporee (`aporee_31411_36098`): Heavy exterior steel train passing bridge (CC / Radio Aporee) — https://archive.org/download/aporee_31411_36098/150720001RD01.mp3
- `train_elev_pass.mp3` — **Global Physical Proxy** (Elbe Bridge, Germany) — Radio Aporee (`aporee_13607_15874`): Fast electric passenger train over viaduct bridge (CC / Radio Aporee) — https://archive.org/download/aporee_13607_15874/schoenhausenElbeBrueckeICE190512.mp3
- `train_mrt_roll.mp3` — **Global Physical Proxy** (Vancouver, Canada) — Radio Aporee (`aporee_53303_60901`): Elevated concrete viaduct metro passby (CC / Radio Aporee) — https://archive.org/download/aporee_53303_60901/vancouverSkytrain20210203.mp3
- `train_diesel_kai.mp3` — **Global Physical Proxy** (Jyvaskyla, Finland) — Wikimedia Commons: ArcticRail Dr16 diesel locomotive idling (CC BY 4.0) — https://upload.wikimedia.org/wikipedia/commons/d/db/ArcticRail_Dr16_idling_Jyv%C3%A4skyl%C3%A4_Railway_Station.opus
- `rail_joint_0..2.mp3` — **Global Physical Proxy** — Trackside steel bogie rail-joint impacts extracted from the Radio Aporee rail recordings above (CC / Radio Aporee)
- `reg_highway.mp3` — **Global Physical Proxy** (Ayalon Bridge) — Radio Aporee (`aporee_30841_35468`): Overhead expressway traffic flow (CC / Radio Aporee) — https://archive.org/download/aporee_30841_35468/AyalonBridge.mp3
- `rain_light.mp3` — **Global Physical Proxy** (Bourne Woods, UK) — Wikimedia Commons: Steady light rain (CC BY-SA 4.0) — https://upload.wikimedia.org/wikipedia/commons/b/ba/Bourne_woods_rain_2020-05-10_0757.mp3
- `thunder_0.mp3` — **Global Physical Proxy** — Wikimedia Commons: Nosferatu thunderclap by Richard Humphries (CC BY 4.0) — https://upload.wikimedia.org/wikipedia/commons/a/ac/Nosferatu_thunderclap_-_Richard_Humphries.wav
- `thunder_1.mp3` — **Global Physical Proxy** (Groningen, Netherlands) — Wikimedia Commons: Lightning Recorded In Groningen 01 (CC BY-SA 4.0) — https://upload.wikimedia.org/wikipedia/commons/7/7f/Lightning_Recorded_In_Groningen_2018-05-13_01.wav
- `thunder_2.mp3` — **Global Physical Proxy** (Groningen, Netherlands) — Wikimedia Commons: Lightning Recorded In Groningen 02 (CC BY-SA 4.0) — https://upload.wikimedia.org/wikipedia/commons/a/aa/Lightning_Recorded_In_Groningen_2018-05-13_02.wav
- `thunder_3.mp3` — **Global Physical Proxy** (Groningen, Netherlands) — Wikimedia Commons: Lightning Recorded In Groningen 05 (CC BY-SA 4.0) — https://upload.wikimedia.org/wikipedia/commons/9/91/Lightning_Recorded_In_Groningen_2018-05-13_05.wav
- `thunder_4.mp3` — **Global Physical Proxy** — Wikimedia Commons: Booming Thunder 2023-10-09 (CC BY-SA 4.0) — https://upload.wikimedia.org/wikipedia/commons/1/13/Booming_Thunder_2023-10-09_2-07-34_am.ogg
- `jet_flyby_a.mp3` — **Global Physical Proxy** — Wikimedia Commons: InspectorJ Boeing flyby (CC BY 4.0) — https://upload.wikimedia.org/wikipedia/commons/3/3a/428086_inspectorj_airplane-boeing-flyby-right-to-left-a.wav
- `jet_flyby_b.mp3` — **Global Physical Proxy** (Berlin TXL, Germany) — Wikimedia Commons: Airplane Flyover + Wingtip Vortex (CC BY-SA 3.0) — https://upload.wikimedia.org/wikipedia/commons/9/9b/2011-06-05_19-32_Berlin_TXL_Airplane_Flyover_plus_Wingtip_Vortex.ogg
- `heli_heavy.mp3` — **Global Physical Proxy** (London, UK) — Wikimedia Commons: Chinook helicopter over Greenwich (CC0) — https://upload.wikimedia.org/wikipedia/commons/3/3c/Chinook_helicopter_flying_over_Greenwich_in_London.ogg
- `heli_light.mp3` — **Global Physical Proxy** — Radio Aporee (`aporee_36195_51892`): Helicopter fly past (CC / Radio Aporee) — https://archive.org/download/aporee_36195_51892/ZOOM0342.mp3
