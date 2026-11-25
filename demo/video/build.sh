#!/bin/bash
# Assemble demo video: title cards + screen recordings + burned English captions.
set -e
cd "$(dirname "$0")"
B=build; V="fps=30,format=yuv420p"
FIT="scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:0:color=0x0F1B3D,setsar=1"
card(){ ffmpeg -v error -y -loop 1 -t $2 -i $1 -vf "scale=1920:1080,setsar=1,$V" -c:v libx264 -crf 18 $B/$3.mp4; }
clip(){ ffmpeg -v error -y -i $1 $4 -an -vf "$2,$FIT,$V" -c:v libx264 -crf 18 $B/$3.mp4; }
card 00-open.png 4 s00
card 01-problem.png 12 s01
card 02-rovo.png 3 s02
clip raw/01-rovo-decision.mp4 "null" s03
card 03-twg.png 3 s04
clip raw/02-rovo-who-decided.mp4 "null" s05
card 04-panel.png 3 s06
clip raw/03-panel-record.mp4 "setpts=1.5*PTS" s07
card 05-mcp.png 3 s08
clip raw/04-mcp.mp4 "null" s09
card 06-close.png 6 s10
ls $B/s*.mp4 | sed "s#^$B/#file '#;s#\$#'#" > $B/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $B/list.txt -c copy $B/joined.mp4
ffmpeg -v error -y -i $B/joined.mp4 -f lavfi -i anullsrc=r=48000:cl=stereo -shortest \
  -vf "subtitles=captions-final.srt:force_style='FontName=DejaVu Sans,FontSize=14,PrimaryColour=&H00FFFFFF,BackColour=&H99000000,BorderStyle=1,Outline=0,Shadow=0,MarginV=16'" \
  -c:v libx264 -crf 20 -preset medium -c:a aac -b:a 64k -movflags +faststart decision-trail-demo.mp4
