#!/bin/sh
cd "$(dirname "$0")"
ffmpeg -y -v error -framerate 30 -i frames/f%04d.jpg -i mix.wav -af loudnorm=I=-15:TP=-1.5 -ar 48000 -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -preset slow -crf 17 -maxrate 16M -bufsize 24M -c:a aac -b:a 192k -t 34.8 -movflags +faststart reel-pilates-ai.mp4
