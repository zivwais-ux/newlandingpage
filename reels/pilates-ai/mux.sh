#!/bin/sh
cd "$(dirname "$0")"
ffmpeg -y -v error -framerate 60 -i frames/f%04d.jpg -i mix.wav -af loudnorm=I=-15:TP=-1.5 -ar 48000 -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -preset medium -crf 17 -maxrate 18M -bufsize 27M -c:a aac -b:a 192k -shortest -movflags +faststart reel-pilates-ai.mp4
