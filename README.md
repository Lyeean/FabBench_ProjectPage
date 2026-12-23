# FabBench · ICLR 2027

This static site runs without a build step. Run `python -m http.server 8010 --bind 127.0.0.1` from this directory. All assets use relative URLs.
In VS Code Remote, forward port `8010` in the Ports panel and open [FabBench](http://localhost:8010/). If VS Code assigns a different local port, use the local address shown in the panel.

The linked FabBench.pdf is the anonymous submission. When the camera-ready version is available, replace the PDF and update the footer, author information and publication links in index.html.

## Process Explorer

Except for MetalSet source sweeps, each frame pairs the simulator's top and bottom resist masks with the corresponding generated SEM target. The green top layer is drawn over the apricot bottom layer on an ivory background. Color indicates layer membership. The frames are discrete samples without interpolation, encoded at two conditions per second.

The exposure sweep runs from 10 to 40 mJ/cm² in steps of 3. Defocus runs from −28 to 28 nm in steps of 7. The quadrupole source parameter runs from 0.17 to 0.33 in steps of 0.02. Dose playback starts at 16 mJ/cm² with zero defocus. Defocus playback defaults to 16 mJ/cm² with an optional 25 mJ/cm² comparison. Both use a pole radius of 0.17 for MetalSet or 0.25 for TestPattern. The source sweep uses 16 mJ/cm² and 0 nm. MetalSet source sweeps compare a fixed 0.17 SEM against the selected SEM because only the 0.17 simulation layers are locally available.

To regenerate the clips, install Pillow and FFmpeg with libx264 and libvpx-vp9. Run `python tools/build_videos.py /path/to/TestPattern`. The input directory must contain mask_images and source0.17 through source0.33 with resist_top, resist_down and target/sem_images. For the five MetalSet examples, add `--metal` to the same command. The sibling directories metal_set and source0.17_fix are required. The original dataset is not bundled.

The benchmark diagram comes from data_pipeline. The two evaluation examples use the enlarged panels of Figure 5 on page 10 of FabBench.pdf. Manrope is distributed under the included OFL.

Rebuild the synchronized response curves with `python tools/build_trends.py /path/to/parameter_lithodata_home_7_6`. Dose uses the fraction of the cropped top layer covered by resist. Focus and source use the stored epe_top.epe_mean in pixels, a symmetric mean nearest-edge distance between the mask and top contour. The graphs describe these simulations at the sampled settings.

## Integrated lithography schematic

The Process Explorer schematic adapts slide 1 of fig_副本.pptx and uses its 64 PAG positions. The schematic illustrates a positive resist process on a 12.8-second cycle at normal speed. It shares playback, pause and speed controls with the parameter sweep. Selecting a stage pauses the sweep and shows that step. Only the paired resist and SEM images represent the specific mask and parameter setting. The schematic does not compute a cross section of that particular mask.

## Dataset sections

Construction shows five stages on one row. Each 25.8-second pass uses one dose, alternating between 25 and 19 mJ/cm². Narrow screens scroll horizontally to the current stage. The layout background is image158.png from slide 4 of fig_副本.pptx. The scan and inset illustrate candidate selection. The original parent layout and coordinates of cell10004 are not known. The example uses MetalSet cell10004 with source0.17 at 0 nm and doses of 25 and 19 mJ/cm². Rebuild it with `python tools/build_construction.py /path/to/parameter_lithodata_home_7_6`. The script uses source0.17_fix simulator outputs and metal_set source0.17 SEM images, gauge g000 and die-level labels. The ControlNet schematic shows the two conditioning layers and illustrates signal flow. The wipe compares stored layers and SEM targets. Run `python tools/build_volume.py` with NumPy, SciPy and Pillow after updating the contours. The orthographic renderer uses 64 signed-distance slices between the two stored interfaces. Height, intermediate sidewalls and process effects are illustrative. The overhead view uses the original top and bottom images directly.

Dataset Composition reveals ID → Mask-OOD → Process-OOD → Source-OOD over 15.5 seconds before advancing to the next of ten example sets. Shuffle picks another set. The ring follows the schematic in Figure 1(b). Panel counts and percentages report the split sizes from Table 2.

Rebuild the 90 SEM images and 20 masks in `assets/examples` with `python tools/build_examples.py /path/to/parameter_lithodata_home_7_6`. TestPattern and MetalSet share the quadrupole source0.17 reference at 25 mJ/cm² and 0 nm defocus. The process panel compares 41 and 45 mJ/cm² at +25 nm and sweeps defocus through −60, −28, 0, +28 and +60 nm at 25 mJ/cm². The source panel switches to quasar at the reference dose and defocus. Pupil icons live in `assets/construction`.

## Alignment and results

The build script crops the 641 × 641 simulator layers at x = 96…607, y = 65…576, matching the SEM field used by hotspotMe.py. Drag the comparison slider in SEM rendering to inspect the registration.

The radar and bar matrix use Tables 3–4 in FabBench.pdf. Radar rank is one plus the number of strictly better scores among all models in the current split. The outer ring is first place. Selecting models changes only visibility. scores.js preserves the printed precision, including reported uncertainties. Unreported metrics are unavailable in the corresponding view. Each bar column starts at zero and ends at the largest reported point estimate for that metric.

## Evaluation and trade-offs

The paired animations highlight fixed Figure 5 examples. The overlays illustrate the comparisons and do not compute scores. The family overview is a page summary derived from the reported point estimates. Within each split, rank the eight models per metric with the radar's tie rule. Average ranks equally across members and metrics in each category (PSNR/LPIPS/FID, Dice/boundary IoU/EPE/CD, status F1/macro F1/micro F1). Turnaround time is excluded. The expandable scatter plot shows individual model values on linear axes. Selecting a model highlights its point. Model profiles retains the radar and the reported uncertainties. When a split lacks a selected axis, the plot returns to FID and CD error.
