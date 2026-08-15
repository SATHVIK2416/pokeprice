@ -1,48 +0,0 @@
# **Architectural Review and Optimization Strategy for the PokePrice Scanning Platform**

## **1\. Validation of the Baseline Architecture**

The initial implementation plan for the "PokePrice" application presents a functional, end-to-end vertical slice of a computer vision and pricing platform1. The proposed baseline relies on a React Native mobile application that captures image inputs and transmits them to a monolithic FastAPI backend1. The backend processes the image using OpenCV for perspective correction, executes a PyTorch-based ConvNeXt V2 Tiny model for classification, extracts text via EasyOCR, and fetches market pricing data1.  
For a personal college project, this architecture is exceptionally well-chosen. Building a monolithic FastAPI backend that handles the entire pipeline—from image localization to deep learning inference and external API requests—provides a clean, demonstrable separation of concerns between the mobile client and the machine learning server. It avoids the immense overhead of distributed microservices while still showcasing a full-stack ML implementation.  
However, to ensure the application runs smoothly during a demonstration and doesn't overwhelm standard student hardware (like a local laptop CPU or free-tier cloud hosting), a few targeted, lightweight optimizations should be applied to the mobile payload, the classification model, and the OCR configuration.

## **2\. Mobile Edge Optimization: Mitigating Image Processing Bottlenecks**

In the baseline architecture, the mobile app captures a photo and sends it to the backend1. Modern smartphones capture extremely high-resolution images (often exceeding 12 to 48 megapixels). Attempting to upload these massive files directly causes long network delays, and manipulating them natively on the mobile device can cause severe performance issues.  
If the project uses expo-image-manipulator to crop or compress the image before uploading, it is critical to implement dimensional limits. Compressing raw, high-resolution images (e.g., 6144 × 8192 pixels) using standard Expo libraries can consume up to 550MB of RAM, causing the application to lag for several seconds or crash entirely due to memory exhaustion on the device2.  
**The Optimization:** Instead of uploading the raw photo or blindly compressing it, implement an iterative or dimensionally-capped resizing step. Limit the maximum width and height to a sensible resolution (e.g., 1024x1024 or 2048x2048 pixels) while maintaining the aspect ratio2. By shrinking the physical dimensions of the image first, the file size drops dramatically—often reducing a 5.2 MB image to under 500 KB—which cuts the upload time from several seconds down to less than one second3. This ensures the FastAPI backend receives a lightweight payload without sacrificing the visual clarity needed for OpenCV and ConvNeXt to function properly.

## **3\. Algorithmic Downscaling: The ConvNeXt V2 Architecture**

The baseline plan correctly identifies the ConvNeXt V2 architecture as a state-of-the-art classifier, but its reliance on the "Tiny" scale variant is unnecessarily heavy for a prototype1.  
The ConvNeXt V2 architecture utilizes a hierarchical design and a Global Response Normalization layer that makes it exceptionally powerful for discerning fine details in highly complex images4. However, the "Tiny" variant contains approximately 28.6 million parameters4. In standard 32-bit floating-point precision, this translates to a model file size of over 100 megabytes. Loading and running a model of this magnitude sequentially on a standard CPU during a project demonstration will result in noticeable latency and high memory consumption.  
**The Optimization:** The project should scale the model backbone down to the ConvNeXt V2 "Atto" or "Femto" variants4.

* **ConvNeXt V2 Atto:** 3.7 Million parameters4.  
* **ConvNeXt V2 Femto:** 5.2 Million parameters6.

These highly efficient models maintain the deep hierarchical structure of the larger variants but drastically reduce the computational burden4. For a constrained dataset like trading cards, a fine-tuned Atto model will provide nearly identical accuracy to the Tiny model but will execute inference in a fraction of the time, making your backend API feel much more responsive.

## **4\. Optical Character Recognition: EasyOCR Refinements**

The baseline architecture utilizes EasyOCR to extract card names and numbers from the processed images to boost confidence scoring1. For a student project, EasyOCR is a fantastic choice because it provides a straightforward Python API and avoids the heavy system-level dependencies required by other frameworks8.  
However, running EasyOCR in its default configuration can be slow, especially if the backend is hosted on a machine without a dedicated CUDA GPU9. Furthermore, trading cards often feature stylistic fonts that can cause the OCR to hallucinate special characters.  
**The Optimization:** To speed up EasyOCR and improve its accuracy for this specific use case, utilize the allowlist parameter during inference10. By forcing EasyOCR to recognize only a subset of characters (e.g., standard alphanumeric characters 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz and basic punctuation), you significantly reduce the search space the algorithm has to process10. This prevents the engine from mistakenly identifying visual noise on the card art as obscure symbols, leading to faster execution times and more reliable text extraction for your pricing API lookups.  
Additionally, ensure the gpu=False parameter is explicitly set if deploying to a free cloud tier (like Render or Heroku) that lacks GPU access, which will prevent the library from attempting to initialize missing CUDA drivers10.

## **5\. Conclusion**

For a personal college project, the original monolithic architecture of PokePrice is highly appropriate and demonstrates a strong understanding of end-to-end system design1. By implementing simple optimizations—such as clamping mobile image resolutions to prevent memory leaks2, substituting the ConvNeXt V2 Tiny model for the ultra-lightweight Atto variant4, and constraining EasyOCR's predictions via an allowlist10—the platform will run substantially faster and consume less memory. These changes require minimal code refactoring while dramatically improving the stability and demonstration quality of the final project.

#### **Works cited**

1. project\_summary.txt  
2. \[expo-image-manipulator\] Performance degradation in manipulate for high-resolution images on iOS since SDK 52 · Issue \#36861 · expo/expo \- GitHub, [https://github.com/expo/expo/issues/36861](https://github.com/expo/expo/issues/36861)  
3. How to Build a Fast Image Compression Tool in React Native for Smoother Uploads (GitHub Repo Included) \- Seven Square, [https://www.sevensquaretech.com/build-react-native-image-compression-tool-with-github-code/](https://www.sevensquaretech.com/build-react-native-image-compression-tool-with-github-code/)  
4. ConvNeXt V2: Co-designing and Scaling ConvNets with Masked Autoencoders \- AWS, [https://programmingoceanacademy.s3.ap-southeast-1.amazonaws.com/academic-papers/ConvNeXt+V2++Co-designing+and+Scaling+ConvNets+with+Masked+Autoencoders.pdf](https://programmingoceanacademy.s3.ap-southeast-1.amazonaws.com/academic-papers/ConvNeXt+V2++Co-designing+and+Scaling+ConvNets+with+Masked+Autoencoders.pdf)  
5. ConvNeXt V2: Co-designing and Scaling ConvNets with Masked Autoencoders \- arXiv, [https://arxiv.org/abs/2301.00808](https://arxiv.org/abs/2301.00808)  
6. Code release for ConvNeXt V2 model \- GitHub, [https://github.com/facebookresearch/ConvNeXt-V2](https://github.com/facebookresearch/ConvNeXt-V2)  
7. ConvNeXt V2: Co-Designing and Scaling ConvNets With Masked Autoencoders \- CVF Open Access, [https://openaccess.thecvf.com/content/CVPR2023/papers/Woo\_ConvNeXt\_V2\_Co-Designing\_and\_Scaling\_ConvNets\_With\_Masked\_Autoencoders\_CVPR\_2023\_paper.pdf](https://openaccess.thecvf.com/content/CVPR2023/papers/Woo_ConvNeXt_V2_Co-Designing_and_Scaling_ConvNets_With_Masked_Autoencoders_CVPR_2023_paper.pdf)  
8. PaddleOCR vs EasyOCR Speed Comparison 2025 \- Codesota, [https://www.codesota.com/ocr/paddleocr-vs-easyocr](https://www.codesota.com/ocr/paddleocr-vs-easyocr)  
9. What is Easy OCR and How to Setup \- LlamaIndex, [https://www.llamaindex.ai/glossary/what-is-easyocr](https://www.llamaindex.ai/glossary/what-is-easyocr)  
10. EasyOCR API Documentation \- jDai \- Jaided AI, [https://www.jaided.ai/easyocr/documentation/](https://www.jaided.ai/easyocr/documentation/)