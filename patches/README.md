# Chromium patches

Keep Jupit-specific Chromium changes as patches here so they remain versioned
in this repository. Make changes in `.chromium/src`, then create a patch from
the Chromium checkout:

```sh
git -C .chromium/src diff --binary > patches/0001-jupit-change.patch
```

`bootstrap.sh` and `build.sh` apply these patches in filename order. Already
applied patches are skipped, so either script can be rerun safely. If you
change the upstream checkout, regenerate the corresponding patch.
