# usage: mpremote connect /dev/cu.usbserial-(number) cp switch.py :main.py
from machine import Pin
import time

sw = {32: Pin(32, Pin.IN, Pin.PULL_UP), 33: Pin(33, Pin.IN, Pin.PULL_UP)}
prev = None
while True:
    state = tuple(p.value() for p in sw.values())
    if state != prev:
        print("D32=%s  D33=%s" % tuple("ON " if v == 0 else "OFF" for v in state))
        prev = state
    time.sleep_ms(10)
