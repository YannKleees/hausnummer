N="P1 P2 P3 P4 P5 S1 02 03 04 05 06 08 09 10 11 12 13 14"; rm -f liste2.txt; D=""
for n in $N; do echo "file 'neu/$n.mp4'" >> liste2.txt; D="$D,$(ffprobe -v error -show_entries format=duration -of csv=p=0 neu/$n.mp4)"; done
python3 musik.py musik2.wav ${D#,} $(echo $N | tr ' ' ',')
ffmpeg -y -loglevel error -f concat -safe 0 -i liste2.txt -i musik2.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart hausnummer-film.mp4
