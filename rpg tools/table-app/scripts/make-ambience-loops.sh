#!/usr/bin/env bash
# Turns the downloaded Freesound previews (CC0) into the Table's seamless, loudness-matched background loops.
# usage (Git Bash, ffmpeg and ffprobe on PATH):
#   scripts/make-ambience-loops.sh "<rpg tools>/ambience-downloads" web/public/ambience
# The downloads are named <freesound id>.ogg (Freesound's high-quality preview). Who made each one: CREDITS.txt.
set -euo pipefail
SRC="$1"; OUT="$2"; mkdir -p "$OUT"
# scene  freesound-id  start-offset(s)  max-length(s)
MAP="tavern 326313 0 120
village 578072 0 120
forest 559389 5 120
swamp 548629 0 120
desert 156414 5 110
night 32655 2 120
campfire 248303 10 120
rain 525046 60 120
storm 237729 0 120
cave 177958 2 110
crypt 657538 0 120
castle 571360 5 120
ship 195193 30 120
battle 175951 0 120
street 36734 2 120
citynight 237329 0 120
cityrain 258165 5 120
bar 237398 2 120
club 178016 0 110
industrial 393398 0 90
abandoned 240895 2 120
office 541117 2 120
serverroom 329907 2 120
garage 144043 0 110
subway 332784 5 120
sirens 577312 0 104
gunfight 205588 0 73"
while read -r scene id off maxlen; do
  in="$SRC/$id.ogg"
  [ -f "$in" ] || { echo "MISSING $scene ($id)"; continue; }
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in")
  # Length of the piece used: from the offset, at most maxlen, leaving a little at the end.
  len=$(awk -v d="$dur" -v o="$off" -v m="$maxlen" 'BEGIN{l=d-o-0.5; if(l>m)l=m; printf "%.3f", l}')
  xf=$(awk -v l="$len" 'BEGIN{x=l*0.12; if(x>4)x=4; if(x<1)x=1; printf "%.3f", x}')
  end=$(awk -v o="$off" -v l="$len" 'BEGIN{printf "%.3f", o+l}')
  head_end=$(awk -v o="$off" -v x="$xf" 'BEGIN{printf "%.3f", o+x}')
  # body = [off+xf, end], head = [off, off+xf]. Crossfading the body's tail into the head makes the loop's end
  # flow straight into its start.
  graph="[0:a]aformat=sample_rates=44100:channel_layouts=stereo,asplit=2[a][b];"
  graph+="[a]atrim=start=${head_end}:end=${end},asetpts=PTS-STARTPTS[body];"
  graph+="[b]atrim=start=${off}:end=${head_end},asetpts=PTS-STARTPTS[head];"
  graph+="[body][head]acrossfade=d=${xf}:c1=qsin:c2=qsin[out]"
  tmp="$OUT/.$scene.wav"
  ffmpeg -nostdin -v error -y -i "$in" -filter_complex "$graph" -map "[out]" -c:a pcm_f32le "$tmp"
  # One fixed gain for the whole loop (a changing gain would jump at the loop point): aim at -24 LUFS,
  # but keep the loudest peak at or below -1 dB.
  stats=$(ffmpeg -nostdin -hide_banner -i "$tmp" -af ebur128=peak=true -f null - 2>&1 | tr -d '\r' | tail -20)
  I=$(echo "$stats" | awk '/I:/{v=$2} END{print v}')
  P=$(echo "$stats" | awk '/Peak:/{v=$2} END{print v}')
  gain=$(awk -v i="$I" -v p="$P" 'BEGIN{g=-24-i; if(p+g>-1)g=-1-p; printf "%.2f", g}')
  ffmpeg -nostdin -v error -y -i "$tmp" -af "volume=${gain}dB" -c:a libvorbis -q:a 3 "$OUT/$scene.ogg"
  rm -f "$tmp"
  got=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$scene.ogg")
  echo "$scene <- $id: loop ${got}s (from ${dur}s), crossfade ${xf}s, ${I} LUFS, peak ${P} dBFS, gain ${gain} dB"
done <<< "$MAP"
