#! python3
# Remember Lamp 기말 하우징 - 미닫이(2레일) 버전, NURBS(Brep) 모델 생성
# 단위 mm. X=폭(좌우), Y=깊이(앞 -60 / 뒤 +60), Z=높이.
# Rhino에서 직접 실행해도 되고(ScriptEditor), rhinocode로 실행하면 새 3dm 파일로 저장.
import math, os
import Rhino
import Rhino.Geometry as G
import System.Drawing as SD

# LOGWRAP
import traceback
LOG = os.path.expanduser('~/Desktop/koreauniv/DesignPrototyping/Final_DS/build_log.txt')
def main():
    TOL = 0.001
    OUT = os.path.expanduser("~/Desktop/koreauniv/DesignPrototyping/Final_DS/housing_sliding_v3_IR4.3dm")

    def box(x0, x1, y0, y1, z0, z1):
        return G.Box(G.Plane.WorldXY, G.Interval(x0, x1), G.Interval(y0, y1), G.Interval(z0, z1)).ToBrep()

    def cyl_y(cx, cz, r, y0, y1):  # 축이 Y 방향인 원기둥
        pl = G.Plane(G.Point3d(cx, y0, cz), G.Vector3d(0, 1, 0))
        return G.Cylinder(G.Circle(pl, r), y1 - y0).ToBrep(True, True)

    def cyl_x(cy, cz, r, x0, x1):
        pl = G.Plane(G.Point3d(x0, cy, cz), G.Vector3d(1, 0, 0))
        return G.Cylinder(G.Circle(pl, r), x1 - x0).ToBrep(True, True)

    def union(breps):
        r = G.Brep.CreateBooleanUnion(breps, TOL)
        if not r or len(r) != 1: raise Exception("union failed %s" % (len(r) if r else 0))
        return r[0]

    def diff(a, cutters):
        r = G.Brep.CreateBooleanDifference([a], cutters, TOL)
        if not r: raise Exception("difference failed")
        return r[0]

    # ---- 중간고사 격자 패턴 (20mm 셀: 가운데 원 Ø8.4 + 셀 경계 중점 사각 3.2)
    def lattice_cutters_front(x0, x1, z0, z1, y0, y1, skip=()):
        cs = []
        nx = int(round((x1 - x0) / 20.0)); nz = int(round((z1 - z0) / 20.0))
        for i in range(nx):
            for j in range(nz):
                if (i, j) in skip: continue
                cx = x0 + 10 + 20 * i; cz = z0 + 10 + 20 * j
                cs.append(cyl_y(cx, cz, 4.2, y0 - 1, y1 + 1))
        for i in range(nx + 1):
            for j in range(nz + 1):
                for (px, pz) in [(x0 + 20 * i, z0 + 10 + 20 * j), (x0 + 10 + 20 * i, z0 + 20 * j)]:
                    if x0 + 3 < px < x1 - 3 and z0 + 3 < pz < z1 - 3:
                        cs.append(box(px - 1.6, px + 1.6, y0 - 1, y1 + 1, pz - 1.6, pz + 1.6))
        return cs

    def lattice_cutters_side(y0, y1, z0, z1, x0, x1):
        cs = []
        ny = int(round((y1 - y0) / 20.0)); nz = int(round((z1 - z0) / 20.0))
        for i in range(ny):
            for j in range(nz):
                cs.append(cyl_x(y0 + 10 + 20 * i, z0 + 10 + 20 * j, 4.2, x0 - 1, x1 + 1))
        for i in range(ny + 1):
            for j in range(nz + 1):
                for (py, pz) in [(y0 + 20 * i, z0 + 10 + 20 * j), (y0 + 10 + 20 * i, z0 + 20 * j)]:
                    if y0 + 3 < py < y1 - 3 and z0 + 3 < pz < z1 - 3:
                        cs.append(box(x0 - 1, x1 + 1, py - 1.6, py + 1.6, pz - 1.6, pz + 1.6))
        return cs

    parts = {}   # name -> (brep, layer)

    # 레일 홈 (Y 범위)
    FRONT_TRACK = (-59.0, -54.0)
    BACK_TRACK = (-53.0, -48.0)

    # 1) 베이스 240x120x40, 아래 뚫린 통 + 바닥 덮개 별도
    base = box(-112, 112, -60, 60, 0, 40)
    cut = [box(-109, 109, -57, 57, -1, 34)]                       # 내부 공간 (천장 두께 6)
    cut += [box(-100, 100, FRONT_TRACK[0], FRONT_TRACK[1], 37, 41),  # 아래 레일 홈 깊이 3
            box(-100, 100, BACK_TRACK[0], BACK_TRACK[1], 37, 41)]
    for cx in (-50, 50):
        for dx in (-18, 18):
            cut.append(box(cx + dx - 9, cx + dx + 9, -24, -16, 30, 41))  # IR 창 18x8 (칸당 2개)
        cut.append(box(cx - 35, cx + 35, -45, 5, 39, 41))            # 물건 자리 홈 70x50x1
    cut.append(box(-84, -66, 56, 61, 4, 16))                         # USB 18x12
    for cx in (-106, 106):
        cut.append(box(cx - 3, cx + 3, 51, 57, 30, 41))              # 배선 통로 6x6
    parts["01_Base"] = (diff(base, cut), "Housing_Terracotta")
    parts["02_BaseCover"] = (box(-108.8, 108.8, -56.8, 56.8, 0, 3), "Housing_Terracotta")

    # 2) 뒤 벽 = 뒤 기둥 2 + 뒤 격자판 t6 (Z40~140)
    bw = union([box(-112, -100, 48, 60, 40, 140), box(100, 112, 48, 60, 40, 140), box(-101, 101, 54, 60, 40, 140)])
    bw = diff(bw, lattice_cutters_front(-100, 100, 40, 140, 54, 60) +
              [box(-109, -103, 51, 57, 39, 141), box(103, 109, 51, 57, 39, 141)])
    parts["03_BackWall"] = (bw, "Housing_Terracotta")

    # 3) 옆 벽 L/R = 앞 기둥 + 옆 격자판 t6 (Y -40~40)
    for name, sx in (("04_SideWall_L", -1), ("05_SideWall_R", 1)):
        x_out, x_in = (-112, -106) if sx < 0 else (106, 112)
        px0, px1 = (-112, -100) if sx < 0 else (100, 112)
        sw = union([box(px0, px1, -60, -48, 40, 140), box(x_out, x_in, -49, 48, 40, 140)])
        sw = diff(sw, lattice_cutters_side(-40, 40, 40, 140, x_out, x_in))
        parts[name] = (sw, "Housing_Terracotta")

    # 4) 상판 + 레일 링 (Z140~170), 아래 위 레일 홈 깊이 8
    top = union([box(-112, 112, -60, 60, 152, 158),
                 box(-112, 112, -60, -46, 140, 153), box(-112, 112, 48, 60, 140, 153),
                 box(-112, -100, -47, 49, 140, 153), box(100, 112, -47, 49, 140, 153)])
    tcut = [box(-100, 100, FRONT_TRACK[0], FRONT_TRACK[1], 139, 148),
            box(-100, 100, BACK_TRACK[0], BACK_TRACK[1], 139, 148),
            box(-109, -103, 51, 57, 139, 148), box(103, 109, 51, 57, 139, 148)]  # 배선
    parts["06_Top"] = (diff(top, tcut), "Housing_Terracotta")

    # 5) 미닫이 문 2장 101x106x4 (격자 5x5, 손잡이 셀 막고 손가락 홈)
    def door(x0, x1, y0, y1, handle_i):
        d = box(x0, x1, y0, y1, 37, 143)
        cs = lattice_cutters_front(x0 if handle_i == 0 else x0, x0 + 100, 40, 140, y0, y1, skip={(handle_i, 2)})
        hx = x0 + 10 + 20 * handle_i
        cs.append(box(hx - 2.5, hx + 2.5, y0 - 1, y0 + 2.5, 83, 97))   # 손가락 홈 (앞면 깊이 2.5)
        return diff(d, cs)
    parts["07_Door_A_front"] = (door(-100, 1, -58.5, -54.5, 0), "Door")
    dB = box(-1, 100, -52.5, -48.5, 37, 143)
    csB = lattice_cutters_front(0, 100, 40, 140, -52.5, -48.5, skip={(4, 2)})
    csB.append(box(87.5, 92.5, -53.5, -50.0, 83, 97))
    parts["08_Door_B_back"] = (diff(dB, csB), "Door")

    # 6) 칸막이 (흰 PLA t5)
    parts["09_Divider"] = (box(-2.5, 2.5, -47, 54, 40, 140), "White_PLA")

    # 7) 디퓨저 커버 2 (천장, 위가 열린 U자)
    for name, cx in (("10_Diffuser_A", -50), ("11_Diffuser_B", 50)):
        c = diff(box(cx - 8, cx + 8, -38.5, 18.5, 146, 152), [box(cx - 7, cx + 7, -37.5, 17.5, 147.5, 153)])
        parts[name] = (c, "White_PLA")

    # ---- 센서/전장 (참고용 더미, 하우징과 안 겹치게 배치)
    for name, cx in (("S_IR_A", -50), ("S_IR_B", 50)):
        for k, dx in enumerate((-18, 18)):
            parts["%s%d" % (name, k + 1)] = (box(cx + dx - 7, cx + dx + 7, -35.5, -4.5, 27, 34), "Sensors")
    parts["S_Arduino_Uno"] = (box(-90, -36.6, -13, 55.6, 3, 18), "Sensors")
    for name, cx in (("S_Stick_A", -50), ("S_Stick_B", 50)):
        parts[name] = (box(cx - 5, cx + 5, -35.5, 15.5, 149, 152), "NeoPixel")

    # ---- 문서에 넣고 저장
    doc = Rhino.RhinoDoc.CreateHeadless(None)
    doc.ModelUnitSystem = Rhino.UnitSystem.Millimeters
    colors = {"Housing_Terracotta": SD.Color.FromArgb(181, 82, 58), "Door": SD.Color.FromArgb(217, 138, 111),
              "White_PLA": SD.Color.FromArgb(240, 240, 240), "Sensors": SD.Color.FromArgb(46, 91, 216),
              "NeoPixel": SD.Color.FromArgb(240, 100, 42)}
    lidx = {}
    for ln, col in colors.items():
        L = Rhino.DocObjects.Layer(); L.Name = ln; L.Color = col
        lidx[ln] = doc.Layers.Add(L)
    report = []
    for name in sorted(parts):
        b, ln = parts[name]
        a = Rhino.DocObjects.ObjectAttributes(); a.Name = name; a.LayerIndex = lidx[ln]
        doc.Objects.AddBrep(b, a)
        bb = b.GetBoundingBox(True)
        report.append("%s solid=%s size=%.1fx%.1fx%.1f" % (name, b.IsSolid, bb.Max.X - bb.Min.X, bb.Max.Y - bb.Min.Y, bb.Max.Z - bb.Min.Z))

    # 겹침 검사 (교집합 부피)
    names = sorted(parts); overlaps = []
    for i in range(len(names)):
        for j in range(i + 1, len(names)):
            bi = parts[names[i]][0]; bj = parts[names[j]][0]
            if not G.BoundingBox.Intersection(bi.GetBoundingBox(True), bj.GetBoundingBox(True)).IsValid: continue
            r = G.Brep.CreateBooleanIntersection(bi, bj, TOL)
            if r:
                v = sum(abs(G.VolumeMassProperties.Compute(x).Volume) for x in r if x)
                if v > 0.01: overlaps.append("%s x %s : %.2f mm3" % (names[i], names[j], v))
    opts = Rhino.FileIO.FileWriteOptions()
    doc.WriteFile(OUT, opts)
    with open(OUT.replace(".3dm", "_report.txt"), "w") as f:
        f.write("\n".join(report) + "\n\nOVERLAPS:\n" + ("\n".join(overlaps) if overlaps else "none") + "\n")
    print("\n".join(report)); print("OVERLAPS:", overlaps or "none"); print("saved", OUT)

try:
    open(LOG,'w').write('start\n')
    main()
    open(LOG,'a').write('done\n')
except Exception:
    open(LOG,'a').write(traceback.format_exc())
