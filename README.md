# Nakhlati

At Liwa Festival in December, a visitor taps a token and steps into a virtual date grove. Months later, when the dates ripen, that visitor has a reason to come back and a question for the same farm. “What’s ready this week?”

![Minimal illustration of a Liwa date stall, a harvest basket and a palm-marked card in Nakhlati’s green and sand palette.](assets/liwa-festival.jpg)

## One-line idea

Nakhlati gives festival visitors a farm to return to through VR and lets farmers tell buyers what’s ready in their own words.

## The visitor journey

The project follows one farm in Al Dhafra through the year. The festival introduces the place. The farmer gives visitors a reason to remember it.

```mermaid
flowchart LR
    dec["December<br/>Tap the farm token"] --> grove["Explore the grove<br/>in VR"]
    grove --> spring["January–June<br/>Follow the farm"]
    spring --> july["July<br/>Hear what is ripe"]
    july --> oct["October<br/>Return as a buyer"]
    class dec,grove,spring grove
    class july,oct harvest
    classDef grove fill:#164f43,color:#fff,stroke:#164f43
    classDef harvest fill:#f6dfab,color:#352510,stroke:#916526
```

| Season | Today | With Nakhlati |
| --- | --- | --- |
| December · Liwa Festival | A visitor meets a grower at the booth. | A tap of the farm’s token opens its virtual grove. |
| January–June · Between visits | After the festival, the visitor hears little from the farm. | Updates let the visitor follow the farm from home. |
| July · Harvest | The grower knows which palms are ready. The visitor may miss the season. | The grower can share which dates are ripe and how much is available. |
| October · Buying season | A buyer looking for dates or honey may have lost touch with the grower. | The buyer can return to a familiar farm and ask what’s available to order. |

## The two features

The virtual grove answers “Where do these dates come from?” The farm assistant answers “What can I get this week?” Both refer to the same grower and harvest.

### 1. VR farm experience

![Minimal illustration of a quiet date grove, a sandy path and distant dunes in Nakhlati’s green and cream palette.](assets/date-farm.jpg)

The majlis gives visitors a landmark as they follow a path into the palm grove. Selecting a palm opens a hotspot about its harvest. That small encounter gives the variety a place in the visitor’s memory before it appears in a farmer’s update.

The demo centers on one reusable farm model, with an NFC token as the point of entry, simple movement or viewpoint changes, and clickable hotspots. Ambient sound, gentle animation, and additional views are optional details.

### 2. AI farm assistant

A farmer can record a short voice note in local Arabic or type the same update. The assistant picks out the harvest, quantity, and timing. When a buyer asks what’s available, the answer comes from the latest farm summary.

```mermaid
flowchart LR
    note["Farmer’s Arabic<br/>voice note or text"] --> summary["Harvest summary<br/>Khenaizi · limited · this week"]
    summary --> reply["Answer in<br/>Arabic or English"]
    buyer["Buyer asks<br/>Which dates are ready?"] --> reply
    class note,buyer grove
    class summary,reply harvest
    classDef grove fill:#164f43,color:#fff,stroke:#164f43
    classDef harvest fill:#f6dfab,color:#352510,stroke:#916526
```

| Who uses it | What they give | What they get |
| --- | --- | --- |
| Farmer | A voice note or text in their own dialect | A short harvest summary with the variety, quantity, and timing |
| Buyer | A question in Arabic or English | A brief text answer grounded in the farmer’s update |

**Farmer’s voice note**

[Listen to the Arabic voice note (WAV, 19 seconds)](assets/elderly.wav)

Example harvest update:

> عندي رطب خنيزي هالأسبوع، والكمية محدودة.

| Harvest | Quantity | Timing |
| --- | --- | --- |
| Khenaizi dates | Limited | This week |

**Buyer asks** “Which dates are ready?”  
**Assistant replies** “The farm has Khenaizi dates this week, in limited quantities.”

The word *limited* carries through from the grower’s note. A buyer gets the detail that matters without the farmer having to estimate an exact weight. Voice replies, product suggestions, and memory of a previous update are possible extensions.

## Final demo flow

1. **At the booth.** A visitor taps or scans the farm token.
2. **In the grove.** The visitor follows the path and opens a palm’s harvest story.
3. **At harvest.** The farmer records the Khenaizi update. The assistant extracts the variety, quantity, and timing.
4. **Back with the buyer.** The visitor asks what’s ready this week and gets an answer drawn from that update.

## Five-day development roadmap

The hackathon scope allows five hours per day. Each milestone pairs something the visitor can explore with something the farmer or buyer can say.

| Day | VR milestone | Assistant milestone |
| --- | --- | --- |
| 1 | A Blender layout establishes the grove, path, and visitor entry point. | Two or three sample updates establish the fields for harvest, quantity, and timing. |
| 2 | The first navigable scene includes palms, hotspots, and an entry sequence for the token. | A farmer update becomes a harvest summary, with a buyer question ready to try. |
| 3 | Visitors can follow the path and read the harvest panels. | Availability questions receive short answers based on the demo data. |
| 4 | The token and grove form one continuous visitor journey. | The assistant’s answers match the farm and harvest shown in VR. |
| 5 | The rehearsal follows the visitor from token to harvest story. | The same rehearsal carries the farmer’s note through to the buyer’s answer. |

## Tools and scope

| Feature | Tools in the project design | Hackathon scope | Beyond the demo |
| --- | --- | --- | --- |
| VR farm | Blender for modeling, WebXR, Three.js or a simple web viewer for exploration, and an NFC token for entry | One reusable farm, a navigable path, and harvest hotspots | More farms, richer scenes, or a digital twin based on a real farm scan |
| AI assistant | Lightweight speech recognition for voice notes and a cost-efficient language model for extraction and Q&A | Farmer input, structured harvest details, and buyer answers in Arabic or English text | Spoken replies, advanced memory, broader evaluation, and workflow automation |

The brief names Gemini 3.8 Flash TTS as an option for spoken replies. The central exchange fits in a few words of text from one farm about one harvest.
