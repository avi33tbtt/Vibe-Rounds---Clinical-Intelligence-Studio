# I want to see why a result says "Needs data"

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed`.

"Needs data" means the analysis could not give a result because something it needs is not in the record. It is not a normal result and not an abnormal one. **Missing is not absent**: a blank means "not recorded", never "none".

1. In the case, find the **CCIS insights** part. (It shows only on a server, for a signed-in role that may use it.)
2. Before you run anything, open **Before you run** and choose **Check this case**. It says in plain words what the record lacks, one line for each kind of gap, for example that a named item has not been recorded.
3. Download the case snapshot (**Download case snapshot**). It holds no name, ID or free text.
4. Run the analysis (see the CCIS **Read results** screen) and choose **Import analysis result**.
5. Read the status on each line (wording from the shared status list):
   - **Documented**: the record holds an entry, shown as recorded.
   - **Needs data**: an entry this reading depends on is not in the record. Record it if you know it, then run again.
   - **Cannot be given**: the record does not allow this to be stated. It is not a result of any kind.
   - **Conflict**: the record holds entries that disagree. Neither is chosen.
   - **Does not apply**: the reading does not apply to this record.
   - **Setting off**: it needs a local setting that is switched off. This tool supplies no setting.
   - **Unreadable**: the screen could not read the result and shows nothing.
6. **Acknowledge** only means "I have seen this". It is not an approval of the result.

**If something looks wrong:** a part of the page is hidden, or **Check this case** does nothing. Your site may not have it switched on; ask your admin.
