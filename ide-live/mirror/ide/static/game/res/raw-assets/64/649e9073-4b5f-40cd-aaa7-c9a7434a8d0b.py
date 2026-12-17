import json
ORIGIN_JSON = "skeleton.json"
OUTPUT_JSON = "skeleton2.json"
with open(ORIGIN_JSON,'r') as load_f:
    load_dict = json.load(load_f)
if "audio" in load_dict["skeleton"]:
    del load_dict["skeleton"]["audio"]
skin_value = load_dict["skins"][0]["attachments"]
load_dict["skins"]={"default": skin_value}
bones = load_dict["animations"]["daiji"]["bones"]
for b,a in bones.items():
    key_time = []
    a["rotate"][0]["time"] = 0
    a["translate"][0]["time"] = 0
    a["scale"][0]["time"] = 0
    rotate = a["rotate"]
    translate = a["translate"]
    scale = a["scale"]
    for item in rotate:
        if "time" in item.keys() and not item["time"] in key_time:
            key_time.append(item["time"])
    for item in translate:
        if "time" in item.keys() and not item["time"] in key_time:
            key_time.append(item["time"])
    for item in scale:
        if "time" in item.keys() and not item["time"] in key_time:
            key_time.append(item["time"])
    rotate_35 = []
    translate_35 = []
    scale_35 = []
    key_time.sort()
    print(b+": "+str(key_time))
    former_r = {"time": 0, "angle": 0}
    former_t = {"time": 0, "x": 0, "y": 0}
    former_s = {"time": 0, "x": 1, "y": 1}
    for t in key_time:
        # rotation
        t_item = {}
        t_item["time"] = t
        for item in rotate:
            try:
                if t == item["time"]:
                    try:
                        t_item["angle"] = item["angle"]
                    except KeyError:
                        t_item["angle"] = 0
                    else:
                        pass
                    try:
                        t_item["curve"] = item["curve"]
                    except KeyError:
                        pass
                    else:
                        pass
            except KeyError:
                pass
            else:
                pass
        rotate_35.append(t_item.copy())
        former_r = t_item
        t_item = {}
        t_item["time"] = t
        for item in translate:
            try:
                if t == item["time"]:
                    try:
                        t_item["x"] = item["x"]
                    except KeyError:
                        t_item["x"] = 0
                    else:
                        pass
                    try:
                        t_item["y"] = item["y"]
                    except KeyError:
                        t_item["y"] = 0
                    else:
                        pass
                    try:
                        t_item["curve"] = item["curve"]
                    except KeyError:
                        pass
                    else:
                        pass
            except KeyError:
                pass
            else:
                pass
        translate_35.append(t_item.copy())
        former_t = t_item
        t_item = {}
        t_item["time"] = t
        for item in scale:
            try:
                if t == item["time"]:
                    try:
                        t_item["x"] = item["x"]
                    except KeyError:
                        t_item["x"] = 1
                    else:
                        pass
                    try:
                        t_item["y"] = item["y"]
                    except KeyError:
                        t_item["y"] = 1
                    else:
                        pass
                    try:
                        t_item["curve"] = item["curve"]
                    except KeyError:
                        pass
                    else:
                        pass
            except KeyError:
                pass
            else:
                pass
        scale_35.append(t_item.copy())
        former_s = t_item    
    a["rotate"] = rotate_35
    a["translate"] = translate_35
    a["scale"] = scale_35
with open(OUTPUT_JSON,"w") as f:
    json.dump(load_dict,f)
    print("动画JSON文件导出完成，导出文件路径：%s" % OUTPUT_JSON)
