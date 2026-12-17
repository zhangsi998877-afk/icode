# coding=UTF-8
'''
Created on 2017年7月5日

@author: shawn
'''
import xml.etree.ElementTree as ET
import os

#储存数据
refName = "stage_1.tmx"
f = open(refName)
tree = ET.parse(f)
root = tree.getroot()
b = root[0]
bak = []
for a in b.findall("tile"):
    bak.append(a)
f.close() 

#生成新文件
allMaps = [d for d in os.listdir(".") if d.endswith(".tmx")]
for mapTmx in allMaps:
    if mapTmx != refName:
        f = open(mapTmx)
        tree = ET.parse(f)
        tileset = tree.getroot()[0]
        for a in tileset.findall("tile"):
            tileset.remove(a)
        for b in bak:
            tileset.append(b)
        f.close()
        tree.write(mapTmx, encoding="utf-8", xml_declaration=True)
        print "replace " + mapTmx + " success!"
print "finish"
        