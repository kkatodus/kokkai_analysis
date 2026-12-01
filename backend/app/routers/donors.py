import os
from fastapi import APIRouter

router = APIRouter(prefix="/donors", tags=["donors"])

# Legacy hardcoded list (unpublished until per-person opt-in is recorded).
# Do NOT delete - this is the only record of previously public names.
# A future webhook will write consented donor display names to storage,
# and this endpoint will read from that store instead.
DONORS = [
    "Kohei Oshida",
    "あさがお",
    "t0m0t05h1n90",
    "AMI-T Co., Ltd. アミット",
    "あきら",
    "MAYUTA",
    "傑木 優",
    "大和魂の会、大和　心",
    "未来塾コミュニティ運営講師、icchy",
    "西 拓磨",
    "医療法人トータルライフ医療会理事長、馬渕茂樹",
    "supermakochan/ありキング",
    "すぎまり",
    "三枝",
    "清島ハリス",
    "フットサルが好きな映像家、Kazuhiro Joy Kimura®︎",
    "前：福岡県福岡市立小学校教師（退職）、鈴木　　太",
    "匠P",
    "末広直也",
    "桜井美空",
    "Sumitarou(SumiYama)",
    "日本人である事の幸せ、KAZUTO",
    "猫の又兵衛",
]


@router.get("/", summary="List of donors")
async def donors() -> dict[str, list[str]]:
    # Gate the public list behind an env var until consent collection is implemented.
    # Only return the hardcoded list if PUBLIC_DONOR_LIST=1.
    # Default: return empty list (list is hidden pending consent).
    if os.environ.get("PUBLIC_DONOR_LIST") == "1":
        return {"donors": DONORS}
    return {"donors": []}
