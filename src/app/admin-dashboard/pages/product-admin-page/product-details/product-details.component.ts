import { Component, computed, inject, input, OnInit, signal, viewChild, ElementRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ProductCarrouselComponent } from '@products/components/product-carrousel/product-carrousel.component';
import { Product } from '@products/interfaces/product.interface';
import { ProductsService } from '@products/services/products.service';
import { FormErrorLabelComponent } from '@shared/components/form-error-label/form-error-label.component';
import { FormUtils } from '@utils/form-utils';
import { firstValueFrom } from 'rxjs';

interface ImageData {
  url: string
  originalName: string
  originalindex: number
}

@Component({
  selector: 'product-details',
  imports: [ProductCarrouselComponent, ReactiveFormsModule, FormErrorLabelComponent],
  templateUrl: './product-details.component.html',
})
export class ProductDetailsComponent implements OnInit {
  fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput')
    
  product = input.required<Product>()

  router = inject(Router)
  fb = inject(FormBuilder)

  productsService = inject(ProductsService)
  wasSaved = signal(false)

  imageFileList: FileList | undefined = undefined
  tempImages = signal<ImageData[]>([])

  imagesToCarousel = computed(() => {
    const currentProductImages = [
      ...this.product().images,
      ...this.tempImages().map(img => img.url)
    ]
    
    return currentProductImages
  })

  sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL']

  productForm = this.fb.group({
    title: ['', Validators.required],
    description: ['', Validators.required],
    slug: ['', [Validators.required, Validators.pattern(FormUtils.slugPattern)]],
    price: [0, [Validators.required, Validators.min(0)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    sizes: [['']],
    images: [[]],
    tags: [''],
    gender: ['men', [Validators.required, Validators.pattern(/men|women|kid|unisex/)]],

  })

  ngOnInit(): void {
    this.setFormValue( this.product() )
  }

  setFormValue(formLike: Partial<Product>) {
    this.productForm.reset( this.product() as any )
    // this.productForm.patchValue(formLike as any)
    this.productForm.patchValue({ tags: formLike.tags?.join(', ') })
  }

  onSizeChange( size: string ) {
    const currentSizes = this.productForm.value.sizes ?? []

    if (currentSizes.includes(size)) {
      currentSizes.splice(currentSizes.indexOf(size), 1)
    } else {
      currentSizes.push(size)
    }

    // Ordenar tallas
    const orderSizes = currentSizes.sort(
      (a, b) => this.sizes.indexOf(a) - this.sizes.indexOf(b)
    );

    this.productForm.patchValue({ sizes: orderSizes })
  }

  async onSubmit() {
    const isValid = this.productForm.valid
    this.productForm.markAllAsTouched()

    if (!isValid) return
    
    console.log(this.productForm.value, { isValid });
    const formValue = this.productForm.value

    const productLike: Partial<Product> = {
      ...(formValue as any),
      tags: formValue.tags
        ?.toLowerCase()
        .split(',')
        .map((tag) => tag.trim()) ?? [],
    }
    console.log({ productLike });

    if (this.product().id === 'new') {
      // Crear producto
      const product = await firstValueFrom(
        this.productsService.createProduct(productLike, this.imageFileList)
      )

      this.router.navigate(['/admin/products', product.id])
      
      // this.productsService.createProduct(productLike)
      //   .subscribe(
      //     (product) => {
      //       this.wasSaved.set(true)
      //     }
      //   );

    } else {

      await firstValueFrom(
        this.productsService.updateProduct(this.product().id, productLike, this.imageFileList)
      )
      // this.productsService.updateProduct(this.product().id, productLike)
      //   .subscribe(
      //     (product) => {
      //       console.log("producto actualizado");
      //     }
      //   )
    }

    this.wasSaved.set(true)
    setTimeout(() => {
      this.wasSaved.set(false)
    }, 2000);

  }

  // Manejo de subida de imagenes
  onFilesChanges( event: Event ) {
    const fileList = (event.target as HTMLInputElement).files

    if (!fileList || fileList.length === 0) this.tempImages.set([])
    
    this.imageFileList = fileList ?? undefined

    const imageData = Array.from(fileList ?? []).map((file, i) => {
      return {
        url: URL.createObjectURL(file),
        originalName: file.name,
        originalindex: i
      }
    })
    
    this.tempImages.set(imageData)
  }

  // Eliminar imagen temporal incluido el input file
  onRemoveImage(image: ImageData) {
    const input = this.fileInput()?.nativeElement
    
    if( !input || !input.files ) return

    const dt = new DataTransfer()

    Array.from(input.files).forEach((file, i) => {
      if( i !== image.originalindex ) dt.items.add(file)
    })
    
    input.files = dt.files
    this.imageFileList = dt.files

    const currentTempImages = this.tempImages()
    const newTempImages = currentTempImages.filter((img) => img.url !== image.url)
    this.tempImages.set(newTempImages)
  }

}
