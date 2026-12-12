# Replaced by wikipull.py - kept so old habits still work.
#   python3 WikitablePullScript.py            == python3 wikipull.py update
import sys
import wikipull

if __name__ == "__main__":
    wikipull.main(sys.argv[1:] or ["update"])
